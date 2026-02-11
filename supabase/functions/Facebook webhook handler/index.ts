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
      const verifyToken = Deno.env.get('FACEBOOK_WEBHOOK_VERIFY_TOKEN');

      if (mode === 'subscribe' && token === verifyToken) {
        console.log('Facebook webhook verified successfully');
        return new Response(challenge, { status: 200 });
      } else {
        console.error('Facebook webhook verification failed');
        return new Response('Forbidden', { status: 403 });
      }
    }

    // Handle webhook events (POST)
    if (req.method === 'POST') {
      const body = await req.json();
      console.log('Facebook webhook received:', JSON.stringify(body, null, 2));

      // Facebook sends events in the "entry" array
      for (const entry of body.entry || []) {
        const pageId = entry.id;

        // Handle feed changes (comments on posts/reels)
        if (entry.changes) {
          for (const change of entry.changes) {
            // Facebook comment events
            if (change.field === 'feed' && change.value?.item === 'comment') {
              const userId = await handleFacebookComment(supabaseService, change.value, pageId);
              if (userId) {
                await logApiCall(supabaseService, {
                  user_id: userId,
                  function_name: 'facebook-webhook-handler',
                  method: 'POST',
                  status_code: 200,
                  request_body: { field: 'feed', comment_id: change.value?.comment_id },
                  response_body: { status: 'processed' },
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
    console.error('Error in Facebook webhook-handler:', error);
    return new Response('Internal server error', { status: 500 });
  }
});

// ── Facebook Comment Handler ──────────────────────────────────────────

async function handleFacebookComment(
  supabaseService: any,
  commentData: any,
  pageId: string
): Promise<string | null> {
  try {
    console.log('Processing Facebook comment:', commentData);

    const postId = commentData.post_id;
    const commentId = commentData.comment_id;
    const senderId = commentData.sender_id || commentData.from?.id;
    const senderName = commentData.sender_name || commentData.from?.name;
    const message = commentData.message;
    const parentId = commentData.parent_id; // For reply comments

    console.log(`Mapped data - post_id: ${postId}, comment_id: ${commentId}, message: "${message}", sender: ${senderId}`);

    // Skip if this is a reply to another comment (optional - remove if you want to process replies too)
    if (parentId) {
      console.log('Skipping reply comment');
      return null;
    }

    if (!postId || !commentId || !senderId || !message) {
      console.log('Missing required data in Facebook webhook payload');
      return null;
    }

    // Find active campaigns for this post
    const { data: campaigns, error: campaignError } = await supabaseService
      .from('campaigns')
      .select(`*, automation_rules (*)`)
      .eq('post_id', postId)
      .eq('status', 'active')
      .eq('platform', 'facebook')
      .in('campaign_type', ['post', 'reel']);

    if (campaignError) {
      console.error('Error fetching Facebook campaigns:', campaignError);
      return null;
    }

    console.log(`Found ${campaigns?.length || 0} active campaigns for Facebook post ${postId}`);
    let campaignUserId: string | null = null;

    for (const campaign of campaigns || []) {
      campaignUserId = campaign.user_id;
      console.log(`Processing campaign ${campaign.id} with ${campaign.automation_rules?.length || 0} rules`);

      // Get the connected Facebook account
      const { data: accountOwner, error: ownerError } = await supabaseService
        .from('connected_accounts')
        .select('account_id, page_id')
        .eq('user_id', campaign.user_id)
        .eq('platform', 'facebook')
        .eq('is_active', true)
        .single();

      if (ownerError) {
        console.error('Error fetching Facebook account owner:', ownerError);
        continue;
      }

      // Skip if comment is from the page owner
      if (accountOwner && (senderId === accountOwner.account_id || senderId === accountOwner.page_id)) {
        console.log(`Skipping comment from page owner (${senderId})`);
        continue;
      }

      let dmSent = false;
      let replyTemplate = null;
      let triggeredRule = null;

      // Check automation rules
      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) continue;

        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map((word: string) => word.trim());
        const commentText = (message || '').toLowerCase();
        const isTriggered = triggerWords.some((word: string) => commentText.includes(word));

        if (isTriggered) {
          console.log(`Facebook comment triggered automation rule: ${rule.trigger_comment}`);
          triggeredRule = rule;
          replyTemplate = rule.reply_template;

          // Check follow status if required
          if (rule.check_follow_status) {
            const isFollowing = await checkFacebookFollowerStatus(supabaseService, senderId, campaign.user_id);
            if (!isFollowing) {
              console.log('User is not following, skipping DM');
              continue;
            }
          }

          // Send DM via Facebook Messenger
          const dmSentSuccessfully = await sendFacebookDirectMessage(
            supabaseService,
            campaign,
            senderId,
            senderName,
            rule.dm_template,
            commentId,
            message,
            postId
          );

          if (dmSentSuccessfully) {
            dmSent = true;
            
            // Send reply comment (optional)
            const finalReplyTemplate = replyTemplate && replyTemplate.trim() !== '' 
              ? replyTemplate 
              : "Check your messages! 📩";
            
            await sendFacebookReplyComment(supabaseService, campaign, commentId, finalReplyTemplate);
            break;
          }
        }
      }

      // Log the event
      if (triggeredRule) {
        const { error: eventError } = await supabaseService
          .from('events')
          .insert({
            campaign_id: campaign.id,
            comment_id: commentId,
            post_id: postId,
            commenter_id: senderId,
            commenter_name: senderName || '',
            comment_text: message,
            processed: dmSent ? 'true' : 'false',
            created_at: new Date().toISOString()
          });

        if (eventError) console.error('Error saving event:', eventError);
      }
    }

    return campaignUserId;
  } catch (error) {
    console.error('Error handling Facebook comment:', error);
    return null;
  }
}

// ── Facebook Helper Functions ────────────────────────────────────────

async function checkFacebookFollowerStatus(
  supabaseService: any,
  userId: string,
  campaignUserId: string
): Promise<boolean> {
  try {
    const { data: account, error } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaignUserId)
      .eq('platform', 'facebook')
      .eq('is_active', true)
      .single();

    if (error || !account) return true; // Default to true if we can't check

    // Check if user likes the page (Facebook's version of following)
    try {
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${userId}/likes/${account.page_id}?access_token=${account.access_token}`
      );
      return response.status === 200;
    } catch {
      return true; // Default to true on error
    }
  } catch {
    return true;
  }
}

async function sendFacebookDirectMessage(
  supabaseService: any,
  campaign: any,
  recipientId: string,
  recipientName: string,
  template: string,
  commentId: string,
  commentText: string,
  postId: string
): Promise<boolean> {
  try {
    // Get the connected Facebook account
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', 'facebook')
      .eq('is_active', true)
      .single();

    if (accountError || !account || !account.page_id) {
      console.error('Error fetching Facebook account:', accountError);
      return false;
    }

    const pageAccessToken = account.access_token;
    if (!pageAccessToken) {
      console.error('No page access token found');
      return false;
    }

    // Get account name for personalization if needed
    let accountName = '';
    if (template.includes('{{account_name}}')) {
      accountName = account.account_name || account.page_name || '';
    }

    // Personalize the message
    const personalizedMessage = template
      .replace(/\{\{username\}\}/g, recipientName || '')
      .replace(/\{\{comment_text\}\}/g, commentText || '')
      .replace(/\{\{account_name\}\}/g, accountName);

    // Facebook Messenger Send API endpoint
    const messageUrl = `https://graph.facebook.com/v18.0/${account.page_id}/messages`;
    
    const messagePayload = {
      recipient: { id: recipientId },
      message: { text: personalizedMessage },
      messaging_type: 'RESPONSE' // This is important for responding to user actions
    };

    console.log('Sending Facebook DM to:', recipientId);

    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...messagePayload,
        access_token: pageAccessToken
      })
    });

    const result = await response.json();

    if (response.ok && result.message_id) {
      console.log(`Facebook DM sent successfully to ${recipientId}, message_id: ${result.message_id}`);
      
      // Log the message in database
      await supabaseService.from('messages').insert({
        campaign_id: campaign.id,
        recipient_id: recipientId,
        recipient_name: recipientName || '',
        message_text: personalizedMessage,
        comment_id: commentId,
        comment_text: commentText,
        status: 'sent',
        created_at: new Date().toISOString()
      });

      return true;
    } else {
      console.error('Failed to send Facebook DM:', result);
      
      // Log the error
      if (result.error) {
        console.error('Facebook API Error:', {
          message: result.error.message,
          type: result.error.type,
          code: result.error.code,
          error_subcode: result.error.error_subcode
        });
      }
      
      return false;
    }
  } catch (error) {
    console.error('Error sending Facebook DM:', error);
    return false;
  }
}

async function sendFacebookReplyComment(
  supabaseService: any,
  campaign: any,
  commentId: string,
  replyTemplate: string
): Promise<boolean> {
  try {
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('access_token, page_id')
      .eq('user_id', campaign.user_id)
      .eq('platform', 'facebook')
      .eq('is_active', true)
      .single();

    if (accountError || !account?.access_token) {
      console.error('Error fetching account for reply:', accountError);
      return false;
    }

    // Facebook Graph API endpoint for comment replies
    const replyUrl = `https://graph.facebook.com/v18.0/${commentId}/comments`;
    
    const response = await fetch(replyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: replyTemplate,
        access_token: account.access_token
      })
    });

    const result = await response.json();

    if (response.ok && result.id) {
      console.log(`Facebook reply comment sent successfully to comment ${commentId}`);
      return true;
    } else {
      console.error('Failed to send Facebook reply:', result);
      return false;
    }
  } catch (error) {
    console.error('Error sending Facebook reply comment:', error);
    return false;
  }
}
