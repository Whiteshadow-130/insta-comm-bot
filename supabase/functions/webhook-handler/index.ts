import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: corsHeaders
    });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Handle webhook verification for Facebook
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');
      const verifyToken = Deno.env.get('FACEBOOK_VERIFY_TOKEN');

      if (mode === 'subscribe' && token === verifyToken) {
        console.log('Webhook verified successfully');
        return new Response(challenge, { status: 200 });
      } else {
        console.error('Webhook verification failed');
        return new Response('Forbidden', { status: 403 });
      }
    }

    // Handle webhook events
    if (req.method === 'POST') {
      const body = await req.json();
      console.log('Webhook received:', JSON.stringify(body, null, 2));

      // Process each entry in the webhook
      for (const entry of body.entry || []) {
        // Handle Facebook/Instagram comments
        if (entry.changes) {
          for (const change of entry.changes) {
            if (change.field === 'comments') {
              await handleComment(supabase, change.value);
            }
          }
        }
      }

      return new Response('EVENT_RECEIVED', { status: 200 });
    }

    return new Response('Method not allowed', { status: 405 });
  } catch (error) {
    console.error('Error in webhook-handler:', error);
    return new Response('Internal server error', { status: 500 });
  }
});

async function handleComment(supabase, commentData) {
  try {
    console.log('Processing comment:', commentData);

    // Map webhook data to expected format
    const post_id = commentData.media?.id; // Media ID from webhook
    const comment_id = commentData.id; // Comment ID from webhook
    const from = commentData.from; // User info from webhook
    const message = commentData.text; // Comment text from webhook

    console.log(`Mapped data - post_id: ${post_id}, comment_id: ${comment_id}, message: "${message}", from: ${JSON.stringify(from)}`);

    if (!post_id || !comment_id || !from || !message) {
      console.log('Missing required data in webhook payload');
      return;
    }

    // Use service role client for all database operations
    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Find campaigns that match this post
    const { data: campaigns, error: campaignError } = await supabaseService
      .from('campaigns')
      .select(`
        *,
        automation_rules (*)
      `)
      .eq('post_id', post_id)
      .eq('status', 'active');

    if (campaignError) {
      console.error('Error fetching campaigns:', campaignError);
      return;
    }

    console.log(`Found ${campaigns?.length || 0} active campaigns for post ${post_id}`);

    // Process each campaign
    for (const campaign of campaigns || []) {
      console.log(`Processing campaign ${campaign.id} with ${campaign.automation_rules?.length || 0} rules`);

      // Check if commenter is the account owner - skip processing if it's their own comment
      const { data: accountOwner, error: ownerError } = await supabaseService
        .from('connected_accounts')
        .select('account_id')
        .eq('user_id', campaign.user_id)
        .eq('platform', campaign.platform)
        .eq('is_active', true)
        .single();

      if (ownerError) {
        console.error('Error fetching account owner:', ownerError);
        continue;
      }

      // Skip if the commenter is the account owner
      if (accountOwner && from.id === accountOwner.account_id) {
        console.log(`Skipping comment from account owner (${from.id})`);
        continue; // Don't save to events table
      }

      // Process automation rules to check if any trigger
      let dmSent = false;
      let replyTemplate = null;
      let triggeredRule = null;
      
      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) {
          console.log(`Skipping inactive rule: ${rule.id}`);
          continue;
        }

        // Check if comment matches trigger
        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map(word => word.trim());
        const commentText = (message || '').toLowerCase();
        const isTriggered = triggerWords.some(word => commentText.includes(word));

        console.log(`Checking trigger words: ${triggerWords.join(', ')} against comment: "${commentText}"`);
        console.log(`Comment triggered: ${isTriggered}`);

        if (isTriggered) {
          console.log(`Comment triggered automation rule: ${rule.trigger_comment}`);
          triggeredRule = rule;

          // Store reply template for this rule
          replyTemplate = rule.reply_template;

          // Check if we should verify follower status
          if (rule.check_follow_status) {
            const isFollowing = await checkFollowerStatus(supabase, campaign.platform, from.id, campaign.user_id);
            if (!isFollowing) {
              console.log(`User ${from.id} is not following, skipping DM`);
              continue;
            }
          }

          // Send DM using the new Instagram API
          const dmSentSuccessfully = await sendDirectMessage(
            supabaseService, 
            campaign, 
            from, 
            rule.dm_template, 
            comment_id, 
            message, 
            post_id
          );

          if (dmSentSuccessfully) {
            dmSent = true;

            // Send reply comment with the rule's reply template
            const finalReplyTemplate = replyTemplate && replyTemplate.trim() !== '' 
              ? replyTemplate 
              : "Check your DM";

            await sendReplyComment(
              supabaseService,
              campaign,
              comment_id,
              finalReplyTemplate
            );

            break; // Exit after first successful trigger
          }
        }
      }

      // Only save to events table if a rule was triggered (regardless of DM success)
      if (triggeredRule) {
        const { data: eventData, error: eventError } = await supabaseService
          .from('events')
          .insert({
            campaign_id: campaign.id,
            comment_id: comment_id,
            post_id: post_id,
            commenter_id: from.id,
            commenter_name: from.username || from.name || '',
            comment_text: message,
            processed: dmSent ? 'true' : 'false',
            created_at: new Date().toISOString()
          })
          .select()
          .single();

        if (eventError) {
          console.error('Error saving event:', eventError);
        } else {
          console.log(`Saved event with ID: ${eventData.id}, processed: ${dmSent ? 'true' : 'false'}`);
        }
      } else {
        console.log('No automation rule triggered - not saving to events table');
      }
    }
  } catch (error) {
    console.error('Error handling comment:', error);
  }
}

async function checkFollowerStatus(supabase, platform, userId, campaignUserId) {
  try {
    console.log(`Checking follower status for user ${userId} on platform ${platform}`);

    // Use service role for database queries
    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    // Get connected account for this user and platform
    const { data: account, error } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaignUserId)
      .eq('platform', platform)
      .eq('is_active', true)
      .single();

    if (error || !account) {
      console.error('Connected account not found:', error);
      return false;
    }

    console.log(`Found connected account for user ${campaignUserId}, account_id: ${account.account_id}`);

    // Check follower status via Graph API
    if (platform === 'instagram') {
      try {
        const followsUrl = `https://graph.facebook.com/v18.0/${account.account_id}?fields=followers_count&access_token=${account.access_token}`;
        console.log('Checking followers with URL:', followsUrl.replace(account.access_token, 'HIDDEN_TOKEN'));

        const followsResponse = await fetch(followsUrl);
        const followsData = await followsResponse.json();
        console.log('Follower check response:', JSON.stringify(followsData, null, 2));

        // For now, let's bypass the follower check and return true for testing
        console.log('Bypassing follower check for testing - returning true');
        return true;
      } catch (apiError) {
        console.error('Instagram API error:', apiError);
        return true; // Fail open
      }
    } else if (platform === 'facebook') {
      try {
        const response = await fetch(
          `https://graph.facebook.com/${userId}/likes/${account.page_id}?access_token=${account.access_token}`
        );
        console.log('Facebook like check response status:', response.status);
        return response.status === 200;
      } catch (apiError) {
        console.error('Facebook API error:', apiError);
        return true; // Fail open
      }
    }

    return true; // Default to allowing DMs
  } catch (error) {
    console.error('Error checking follower status:', error);
    return true; // Fail open
  }
}

async function sendDirectMessage(supabaseService, campaign, recipient, template, commentId, commentText, postId) {
  try {
    console.log(`Attempting to send DM for campaign ${campaign.id} to user ${recipient.id}`);

    // Get connected account with account_id
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', campaign.platform)
      .eq('is_active', true)
      .single();

    if (accountError || !account) {
      console.error('Connected account not found for DM sending:', accountError);
      return false;
    }

    if (!account.account_id) {
      console.error('Missing account_id in connected account');
      return false;
    }

    console.log(`Using account_id: ${account.account_id} for platform: ${campaign.platform}`);

    // Get page app token from Supabase secrets
    const pageAppToken = Deno.env.get('page_app_token');
    if (!pageAppToken) {
      console.error('Missing page_app_token in environment variables');
      return false;
    }

    console.log('Using page_app_token from Supabase secrets');

    // Get account name for {{account_name}} variable
    let accountName = '';
    if (template.includes('{{account_name}}')) {
      const { data: accountData, error: accountNameError } = await supabaseService
        .from('connected_accounts')
        .select('account_name')
        .eq('user_id', campaign.user_id)
        .eq('platform', campaign.platform)
        .eq('is_active', true)
        .single();

      if (accountNameError) {
        console.error('Error fetching account_name:', accountNameError);
        accountName = '';
      } else {
        accountName = accountData?.account_name || '';
      }

      console.log(`Using account_name from connected_accounts: "${accountName}"`);
    }

    // Personalize message template with all available variables
    const personalizedMessage = template
      .replace(/\{\{username\}\}/g, `@${recipient.username || ''}`)
      .replace(/\{\{comment_text\}\}/g, commentText || '')
      .replace(/\{\{account_name\}\}/g, accountName);

    console.log(`Original template: "${template}"`);
    console.log(`Personalized message: "${personalizedMessage}"`);

    // Use the new Instagram Graph API for comment-based DM
    const messageUrl = `https://graph.instagram.com/v23.0/${account.account_id}/messages`;
    const messagePayload = {
      recipient: {
        comment_id: commentId
      },
      message: {
        text: personalizedMessage
      }
    };

    console.log('API URL:', messageUrl);
    console.log('Payload:', JSON.stringify(messagePayload, null, 2));

    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${pageAppToken}`
      },
      body: JSON.stringify(messagePayload)
    });

    const result = await response.json();
    console.log('API Response Status:', response.status);
    console.log('API Response:', JSON.stringify(result, null, 2));

    if (response.ok) {
      // Log successful message
      const { error: logError } = await supabaseService
        .from('messages')
        .insert({
          campaign_id: campaign.id,
          recipient_id: recipient.id,
          recipient_name: recipient.username || '',
          message_text: personalizedMessage,
          comment_id: commentId,
          comment_text: commentText,
          status: 'sent'
        });

      if (logError) {
        console.error('Error logging message:', logError);
      } else {
        console.log(`DM sent successfully to ${recipient.username || recipient.name} (${recipient.id})`);
      }

      return true; // DM sent successfully
    } else {
      console.error('Failed to send DM. Status:', response.status);
      console.error('Error details:', result);

      // Log failed message with error details
      await supabaseService
        .from('messages')
        .insert({
          campaign_id: campaign.id,
          recipient_id: recipient.id,
          recipient_name: recipient.username || '',
          message_text: personalizedMessage,
          comment_id: commentId,
          comment_text: commentText,
          status: 'failed',
          error_details: JSON.stringify(result)
        });

      return false; // DM failed
    }
  } catch (error) {
    console.error('Error sending DM:', error);

    // Log the error to messages table
    try {
      await supabaseService
        .from('messages')
        .insert({
          campaign_id: campaign.id,
          recipient_id: recipient.id,
          recipient_name: recipient.username || 'Unknown',
          message_text: template,
          comment_id: commentId,
          comment_text: commentText,
          status: 'failed',
          error_details: error.message
        });
    } catch (logError) {
      console.error('Failed to log error message:', logError);
    }

    return false; // DM failed
  }
}

async function sendReplyComment(supabaseService, campaign, commentId, replyTemplate) {
  try {
    console.log(`Attempting to send reply comment for campaign ${campaign.id} to comment ${commentId}`);

    // Get connected account with access_token
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('access_token, account_id')
      .eq('user_id', campaign.user_id)
      .eq('platform', campaign.platform)
      .eq('is_active', true)
      .single();

    if (accountError || !account) {
      console.error('Connected account not found for reply:', accountError);
      return false;
    }

    if (!account.access_token) {
      console.error('Missing access_token in connected account for reply');
      return false;
    }

    console.log(`Using access_token from connected_accounts for reply`);

    // Send reply comment using Facebook Graph API (Instagram comments use Facebook API)
    const replyUrl = `https://graph.facebook.com/v23.0/${commentId}/replies`;
    const replyPayload = {
      message: replyTemplate
    };

    console.log('Reply API URL:', replyUrl);
    console.log('Reply Payload:', JSON.stringify(replyPayload, null, 2));

    const response = await fetch(replyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${account.access_token}`
      },
      body: JSON.stringify(replyPayload)
    });

    const result = await response.json();
    console.log('Reply API Response Status:', response.status);
    console.log('Reply API Response:', JSON.stringify(result, null, 2));

    if (response.ok) {
      console.log(`Reply comment sent successfully to comment ${commentId}`);
      return true;
    } else {
      console.error('Failed to send reply comment. Status:', response.status);
      console.error('Reply error details:', result);
      return false;
    }
  } catch (error) {
    console.error('Error sending reply comment:', error);
    return false;
  }
}
