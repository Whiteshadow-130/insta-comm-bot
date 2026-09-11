import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

async function logApiCall(supabaseService: any, logData: {
  user_id?: string;
  function_name: string;
  method: string;
  status_code: number;
  request_body?: any;
  response_body?: any;
  error_message?: string;
  duration_ms?: number;
}) {
  try {
    if (!logData.user_id) return;
    await supabaseService.from('api_logs').insert({
      user_id: logData.user_id,
      function_name: logData.function_name,
      method: logData.method,
      status_code: logData.status_code,
      request_body: logData.request_body || null,
      response_body: logData.response_body || null,
      error_message: logData.error_message || null,
      duration_ms: logData.duration_ms || null,
    });
  } catch (e) {
    console.error('Failed to write api log:', e);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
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

      for (const entry of body.entry || []) {
        // Handle comment-based webhooks (posts/reels)
        if (entry.changes) {
          for (const change of entry.changes) {
            if (change.field === 'comments') {
              const userId = await handleComment(supabaseService, change.value);
              if (userId) {
                await logApiCall(supabaseService, {
                  user_id: userId,
                  function_name: 'webhook-handler',
                  method: 'POST',
                  status_code: 200,
                  request_body: body,
                  response_body: { status: 'processed', entry_id: entry.id, change_field: change.field, comment_data: change.value },
                  duration_ms: Date.now() - startTime,
                });
              }
            }
          }
        }

        // Handle messaging-based webhooks (story replies)
        if (entry.messaging) {
          for (const messagingEvent of entry.messaging) {
            if (messagingEvent.message?.reply_to?.story) {
              const userId = await handleStoryReply(supabaseService, messagingEvent, entry.id);
              if (userId) {
                await logApiCall(supabaseService, {
                  user_id: userId,
                  function_name: 'webhook-handler',
                  method: 'POST',
                  status_code: 200,
                  request_body: body,
                  response_body: { status: 'processed', entry_id: entry.id, story_id: messagingEvent.message.reply_to.story.id, sender: messagingEvent.sender, message: messagingEvent.message },
                  duration_ms: Date.now() - startTime,
                });
              }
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

// ── Story Reply Handler ──────────────────────────────────────────────

async function handleStoryReply(supabaseService: any, messagingEvent: any, recipientIgId: string): Promise<string | null> {
  try {
    const storyId = messagingEvent.message.reply_to.story.id;
    const senderId = messagingEvent.sender.id;
    const messageText = messagingEvent.message.text || '';
    const messageId = messagingEvent.message.mid;

    console.log(`Processing story reply - story_id: ${storyId}, sender: ${senderId}, text: "${messageText}"`);

    // Find active story campaigns matching this story ID
    const { data: campaigns, error: campaignError } = await supabaseService
      .from('campaigns')
      .select(`*, automation_rules (*)`)
      .eq('post_id', storyId)
      .eq('campaign_type', 'story')
      .eq('status', 'active');

    if (campaignError) {
      console.error('Error fetching story campaigns:', campaignError);
      return null;
    }

    console.log(`Found ${campaigns?.length || 0} active story campaigns for story ${storyId}`);
    let campaignUserId: string | null = null;

    for (const campaign of campaigns || []) {
      campaignUserId = campaign.user_id;

      // Skip if the sender is the account owner
      const { data: accountOwner } = await supabaseService
        .from('connected_accounts')
        .select('account_id')
        .eq('user_id', campaign.user_id)
        .eq('platform', 'instagram')
        .eq('is_active', true)
        .single();

      if (accountOwner && senderId === accountOwner.account_id) {
        console.log(`Skipping story reply from account owner (${senderId})`);
        continue;
      }

      let dmSent = false;
      let triggeredRule = null;

      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) continue;

        // Check trigger words
        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map((w: string) => w.trim()).filter(Boolean);
        const replyText = messageText.toLowerCase();
        // If trigger is empty, match any reply; otherwise check keywords
        const isTriggered = triggerWords.length === 0 || triggerWords.some((w: string) => replyText.includes(w));

        if (isTriggered) {
          console.log(`Story reply triggered rule: ${rule.trigger_comment || '(any)'}`);
          triggeredRule = rule;

          if (rule.check_follow_status) {
            const isFollowing = await checkFollowerStatus(supabaseService, 'instagram', senderId, campaign.user_id);
            if (!isFollowing) continue;
          }

          // Send button template DM for story campaigns
          const sent = await sendStoryReplyDM(supabaseService, campaign, senderId, rule, messageText, messageId, storyId);
          if (sent) {
            dmSent = true;
            break;
          }
        }
      }

      if (triggeredRule) {
        await supabaseService.from('events').insert({
          campaign_id: campaign.id,
          comment_id: messageId,
          post_id: storyId,
          commenter_id: senderId,
          commenter_name: senderId,
          comment_text: messageText,
          processed: dmSent,
          created_at: new Date().toISOString()
        });
      }
    }

    return campaignUserId;
  } catch (error) {
    console.error('Error handling story reply:', error);
    return null;
  }
}

async function sendStoryReplyDM(
  supabaseService: any, campaign: any, senderId: string,
  rule: any, messageText: string, messageId: string, storyId: string
): Promise<boolean> {
  try {
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', 'instagram')
      .eq('is_active', true)
      .single();

    if (accountError || !account?.account_id) return false;

    const pageAppToken = Deno.env.get('page_app_token');
    if (!pageAppToken) return false;

    // Personalize text
    let replyTextContent = (rule.reply_text || rule.dm_template || 'Thanks for replying to my story!')
      .replace(/\{\{username\}\}/g, senderId)
      .replace(/\{\{comment_text\}\}/g, messageText);

    const buttonUrl = typeof rule.button_url === 'string' ? rule.button_url.trim() : '';
    const buttonTitle = (campaign.name || 'Link').trim().slice(0, 20) || 'Link';

    // Build message payload
    let messagePayload: any;
    if (buttonUrl) {
      // Button template with link
      messagePayload = {
        recipient: { id: senderId },
        message: {
          attachment: {
            type: 'template',
            payload: {
              template_type: 'button',
              text: replyTextContent,
              buttons: [
                {
                  type: 'web_url',
                  url: buttonUrl,
                  title: buttonTitle
                }
              ]
            }
          }
        }
      };
    } else {
      // Plain text message
      messagePayload = {
        recipient: { id: senderId },
        message: { text: replyTextContent }
      };
    }

    const messageUrl = `https://graph.instagram.com/v21.0/me/messages`;
    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${pageAppToken}` },
      body: JSON.stringify(messagePayload)
    });

    const result = await response.json();

    if (response.ok) {
      console.log(`Story DM sent successfully to ${senderId}`, result);
      await supabaseService.from('messages').insert({
        campaign_id: campaign.id,
        recipient_id: senderId,
        recipient_name: senderId,
        message_text: replyTextContent,
        comment_id: messageId,
        comment_text: messageText,
        status: 'sent'
      });
      return true;
    } else {
      console.error('Failed to send story DM:', result);
      // Log the full error response for debugging
      await logApiCall(supabaseService, {
        user_id: campaign.user_id,
        function_name: 'webhook-handler',
        method: 'POST',
        status_code: response.status,
        request_body: { action: 'sendStoryReplyDM', payload: messagePayload, url: messageUrl },
        response_body: result,
        error_message: `Story DM failed: ${JSON.stringify(result)}`,
        duration_ms: 0,
      });
      return false;
    }
  } catch (error) {
    console.error('Error sending story DM:', error);
    return false;
  }
}

// ── Comment Handler (Posts/Reels) ────────────────────────────────────

async function handleComment(supabaseService: any, commentData: any): Promise<string | null> {
  try {
    console.log('Processing comment:', commentData);

    const post_id = commentData.media?.id;
    const comment_id = commentData.id;
    const from = commentData.from;
    const message = commentData.text;

    console.log(`Mapped data - post_id: ${post_id}, comment_id: ${comment_id}, message: "${message}", from: ${JSON.stringify(from)}`);

    if (!post_id || !comment_id || !from || !message) {
      console.log('Missing required data in webhook payload');
      return null;
    }

    const { data: campaigns, error: campaignError } = await supabaseService
      .from('campaigns')
      .select(`*, automation_rules (*)`)
      .eq('post_id', post_id)
      .eq('status', 'active')
      .in('campaign_type', ['post', 'reel']);

    if (campaignError) {
      console.error('Error fetching campaigns:', campaignError);
      return null;
    }

    console.log(`Found ${campaigns?.length || 0} active campaigns for post ${post_id}`);
    let campaignUserId: string | null = null;

    for (const campaign of campaigns || []) {
      campaignUserId = campaign.user_id;
      console.log(`Processing campaign ${campaign.id} with ${campaign.automation_rules?.length || 0} rules`);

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

      if (accountOwner && from.id === accountOwner.account_id) {
        console.log(`Skipping comment from account owner (${from.id})`);
        continue;
      }

      let dmSent = false;
      let replyTemplate = null;
      let triggeredRule = null;
      
      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) continue;

        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map((word: string) => word.trim());
        const commentText = (message || '').toLowerCase();
        const isTriggered = triggerWords.some((word: string) => commentText.includes(word));

        if (isTriggered) {
          console.log(`Comment triggered automation rule: ${rule.trigger_comment}`);
          triggeredRule = rule;
          replyTemplate = rule.reply_template;

          if (rule.check_follow_status) {
            const isFollowing = await checkFollowerStatus(supabaseService, campaign.platform, from.id, campaign.user_id);
            if (!isFollowing) continue;
          }

          const dmSentSuccessfully = await sendDirectMessage(
            supabaseService,
            campaign,
            from,
            rule.dm_template,
            rule.button_url,
            comment_id,
            message,
            post_id
          );

          if (dmSentSuccessfully) {
            dmSent = true;
            const finalReplyTemplate = replyTemplate && replyTemplate.trim() !== '' ? replyTemplate : "Check your DM";
            await sendReplyComment(supabaseService, campaign, comment_id, finalReplyTemplate);
            break;
          }
        }
      }

      if (triggeredRule) {
        const { error: eventError } = await supabaseService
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
          });

        if (eventError) console.error('Error saving event:', eventError);
      }
    }

    return campaignUserId;
  } catch (error) {
    console.error('Error handling comment:', error);
    return null;
  }
}

// ── Shared Helpers ───────────────────────────────────────────────────

async function checkFollowerStatus(supabaseService: any, platform: string, userId: string, campaignUserId: string) {
  try {
    const { data: account, error } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaignUserId)
      .eq('platform', platform)
      .eq('is_active', true)
      .single();

    if (error || !account) return false;

    if (platform === 'instagram') {
      try {
        const followsUrl = `https://graph.facebook.com/v18.0/${account.account_id}?fields=followers_count&access_token=${account.access_token}`;
        await fetch(followsUrl);
        return true;
      } catch { return true; }
    } else if (platform === 'facebook') {
      try {
        const response = await fetch(`https://graph.facebook.com/${userId}/likes/${account.page_id}?access_token=${account.access_token}`);
        return response.status === 200;
      } catch { return true; }
    }
    return true;
  } catch { return true; }
}

async function sendDirectMessage(supabaseService: any, campaign: any, recipient: any, template: string, buttonUrlValue: string | null, commentId: string, commentText: string, postId: string) {
  try {
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', campaign.platform)
      .eq('is_active', true)
      .single();

    if (accountError || !account || !account.account_id) return false;

    const pageAppToken = Deno.env.get('page_app_token');
    if (!pageAppToken) return false;

    let accountName = '';
    if (template.includes('{{account_name}}')) {
      const { data: accountData } = await supabaseService
        .from('connected_accounts')
        .select('account_name')
        .eq('user_id', campaign.user_id)
        .eq('platform', campaign.platform)
        .eq('is_active', true)
        .single();
      accountName = accountData?.account_name || '';
    }

    const personalizedMessage = template
      .replace(/\{\{username\}\}/g, `@${recipient.username || ''}`)
      .replace(/\{\{comment_text\}\}/g, commentText || '')
      .replace(/\{\{account_name\}\}/g, accountName);

    const messageUrl = `https://graph.instagram.com/v23.0/${account.account_id}/messages`;
    const buttonUrl = typeof buttonUrlValue === 'string' ? buttonUrlValue.trim() : '';
    const buttonTitle = (campaign.name || 'Link').trim().slice(0, 20) || 'Link';
    const messagePayload = {
      recipient: { comment_id: commentId },
      message: buttonUrl
        ? {
            attachment: {
              type: 'template',
              payload: {
                template_type: 'button',
                text: personalizedMessage,
                buttons: [{ type: 'web_url', url: buttonUrl, title: buttonTitle }]
              }
            }
          }
        : { text: personalizedMessage }
    };

    console.log('Sending comment DM:', JSON.stringify({ messageUrl, messagePayload }));

    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${pageAppToken}` },
      body: JSON.stringify(messagePayload)
    });

    const result = await response.json();

    if (response.ok) {
      await supabaseService.from('messages').insert({
        campaign_id: campaign.id,
        recipient_id: recipient.id,
        recipient_name: recipient.username || '',
        message_text: personalizedMessage,
        comment_id: commentId,
        comment_text: commentText,
        status: 'sent'
      });
      return true;
    } else {
      console.error('Failed to send DM:', result);
      // Log the full error response for debugging
      await logApiCall(supabaseService, {
        user_id: campaign.user_id,
        function_name: 'webhook-handler',
        method: 'POST',
        status_code: response.status,
        request_body: { action: 'sendDirectMessage', payload: messagePayload, url: messageUrl },
        response_body: result,
        error_message: `DM failed: ${JSON.stringify(result)}`,
        duration_ms: 0,
      });
      return false;
    }
  } catch (error) {
    console.error('Error sending DM:', error);
    return false;
  }
}

async function sendReplyComment(supabaseService: any, campaign: any, commentId: string, replyTemplate: string) {
  try {
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('access_token, account_id')
      .eq('user_id', campaign.user_id)
      .eq('platform', campaign.platform)
      .eq('is_active', true)
      .single();

    if (accountError || !account?.access_token) return false;

    const replyUrl = `https://graph.facebook.com/v23.0/${commentId}/replies`;
    const response = await fetch(replyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${account.access_token}` },
      body: JSON.stringify({ message: replyTemplate })
    });

    const result = await response.json();
    if (response.ok) {
      console.log(`Reply comment sent successfully to comment ${commentId}`);
      return true;
    } else {
      console.error('Failed to send reply:', result);
      return false;
    }
  } catch (error) {
    console.error('Error sending reply comment:', error);
    return false;
  }
}
