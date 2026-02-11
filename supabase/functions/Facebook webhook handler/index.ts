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

  const supabaseService = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    const url = new URL(req.url);

    // Handle webhook verification for Facebook (GET, no auth required)
    if (req.method === 'GET') {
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

      for (const entry of body.entry || []) {
        const pageId = entry.id;

        if (entry.changes) {
          for (const change of entry.changes) {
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
    const parentId = commentData.parent_id;

    console.log(`Mapped data - post_id: ${postId}, comment_id: ${commentId}, message: "${message}", sender: ${senderId}`);

    // Skip replies to other comments (only handle top-level comments)
    if (parentId && parentId !== postId) {
      console.log('Skipping reply to another comment (not top-level)');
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

    if (!campaigns || campaigns.length === 0) {
      console.log(`⚠️ No campaigns found! Looking for:`);
      console.log(`  - post_id: "${postId}"`);
      console.log(`  - platform: "facebook"`);
      console.log(`  - status: "active"`);
      console.log(`  - campaign_type: "post" or "reel"`);
    }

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

          // Check follow status if required
          if (rule.check_follow_status) {
            const isFollowing = await checkFacebookFollowerStatus(supabaseService, senderId, campaign.user_id);
            if (!isFollowing) {
              console.log('User is not following, skipping');
              continue;
            }
          }

          // Step 1: Try to send DM first
          const dmResult = await sendFacebookDirectMessage(
            supabaseService,
            campaign,
            senderId,
            senderName,
            rule.dm_template,
            commentId,
            message,
            postId
          );

          if (dmResult.sent) {
            // ✅ DM sent — also send a comment reply notifying them to check DMs
            dmSent = true;
            const replyText = rule.reply_template?.trim()
              ? rule.reply_template
              : "Check your messages! 📩";

            await sendFacebookReplyComment(
              supabaseService,
              campaign,
              commentId,
              replyText,
              senderId,
              senderName
            );
            console.log(`✅ DM sent + comment reply posted for comment ${commentId}`);

          } else if (dmResult.fallbackToComment) {
            // ⚠️ DM failed (outside 24hr window) — send full message as @mention comment reply
            dmSent = false;
            console.log(`⚠️ DM unavailable for ${senderId}, falling back to @mention comment reply`);

            // Use reply_template if set, otherwise use the dm_template content as the reply
            const fallbackReply = rule.reply_template?.trim()
              ? rule.reply_template
              : rule.dm_template;

            await sendFacebookReplyComment(
              supabaseService,
              campaign,
              commentId,
              fallbackReply,
              senderId,
              senderName
            );
            console.log(`✅ @mention comment reply posted as DM fallback for comment ${commentId}`);

          } else {
            // ❌ DM failed for another reason (token expired, etc.)
            dmSent = false;
            console.log(`❌ DM failed for ${senderId} (non-recoverable error)`);
          }

          break;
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

    if (error || !account) return true;

    try {
      const response = await fetch(
        `https://graph.facebook.com/v18.0/${userId}/likes/${account.page_id}?access_token=${account.access_token}`
      );
      return response.status === 200;
    } catch {
      return true;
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
): Promise<{ sent: boolean; fallbackToComment: boolean }> {
  try {
    const { data: account, error: accountError } = await supabaseService
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', 'facebook')
      .eq('is_active', true)
      .single();

    if (accountError || !account || !account.page_id) {
      console.error('Error fetching Facebook account:', accountError);
      return { sent: false, fallbackToComment: true };
    }

    const pageAccessToken = account.access_token;
    if (!pageAccessToken) {
      console.error('No page access token found');
      return { sent: false, fallbackToComment: true };
    }

    let accountName = '';
    if (template.includes('{{account_name}}')) {
      accountName = account.account_name || account.page_name || '';
    }

    const personalizedMessage = template
      .replace(/\{\{username\}\}/g, recipientName || '')
      .replace(/\{\{comment_text\}\}/g, commentText || '')
      .replace(/\{\{account_name\}\}/g, accountName);

    const messageUrl = `https://graph.facebook.com/v18.0/${account.page_id}/messages`;

    console.log('Sending Facebook DM to:', recipientId);

    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: { id: recipientId },
        message: { text: personalizedMessage },
        messaging_type: 'RESPONSE',
        access_token: pageAccessToken
      })
    });

    const result = await response.json();

    if (response.ok && result.message_id) {
      console.log(`Facebook DM sent successfully to ${recipientId}, message_id: ${result.message_id}`);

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

      return { sent: true, fallbackToComment: false };

    } else {
      const errorCode = result.error?.code;
      const errorSubcode = result.error?.error_subcode;

      console.error('Failed to send Facebook DM:', result);

      // Error 551 / subcode 1545041 = user outside 24hr messaging window
      // Trigger fallback to @mention comment reply
      if (errorCode === 551 || errorSubcode === 1545041) {
        console.log(`User ${recipientId} is outside the 24hr messaging window. Falling back to @mention comment reply.`);
        return { sent: false, fallbackToComment: true };
      }

      // Error 190 = access token expired
      if (errorCode === 190) {
        console.error('Page access token expired. Re-authentication required.');
        return { sent: false, fallbackToComment: false };
      }

      console.error('Facebook API Error:', {
        message: result.error?.message,
        type: result.error?.type,
        code: errorCode,
        error_subcode: errorSubcode,
      });

      return { sent: false, fallbackToComment: false };
    }
  } catch (error) {
    console.error('Error sending Facebook DM:', error);
    return { sent: false, fallbackToComment: true };
  }
}

async function sendFacebookReplyComment(
  supabaseService: any,
  campaign: any,
  commentId: string,
  replyTemplate: string,
  mentionUserId?: string,   // Facebook user ID to @mention
  mentionUserName?: string  // fallback display name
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

    // Build message with @mention prefix if userId provided
    // Facebook @mention format: @[USER_ID]
    const message = mentionUserId
      ? `@[${mentionUserId}] ${replyTemplate}`
      : replyTemplate;

    const replyUrl = `https://graph.facebook.com/v18.0/${commentId}/comments`;

    console.log(`Sending comment reply to ${commentId}${mentionUserId ? ` with @mention for ${mentionUserId}` : ''}`);

    const response = await fetch(replyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        access_token: account.access_token
      })
    });

    const result = await response.json();

    if (response.ok && result.id) {
      console.log(`✅ Comment reply sent successfully to comment ${commentId}`);
      return true;
    }

    // If @mention caused the failure, retry without it
    if (mentionUserId && result.error) {
      console.warn(`@mention reply failed (${result.error.message}), retrying without mention...`);

      const fallbackResponse = await fetch(replyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: replyTemplate,
          access_token: account.access_token
        })
      });

      const fallbackResult = await fallbackResponse.json();

      if (fallbackResponse.ok && fallbackResult.id) {
        console.log(`✅ Comment reply sent (without @mention) to comment ${commentId}`);
        return true;
      }

      console.error('Fallback comment reply also failed:', fallbackResult);
      return false;
    }

    console.error('Failed to send Facebook reply:', result);
    return false;

  } catch (error) {
    console.error('Error sending Facebook reply comment:', error);
    return false;
  }
}
