import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    // Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseAuth = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAuth.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { commentId, postId, username, commentText } = await req.json();

    if (!commentId || !postId) {
      return new Response(JSON.stringify({ error: 'Missing commentId or postId' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const pageAppToken = Deno.env.get('page_app_token');
    if (!pageAppToken) {
      return new Response(JSON.stringify({ error: 'page_app_token not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Find active campaigns for this post
    const { data: campaigns, error: campaignError } = await supabaseService
      .from('campaigns')
      .select('*, automation_rules(*)')
      .eq('post_id', postId)
      .eq('status', 'active')
      .eq('user_id', user.id);

    if (campaignError) {
      console.error('Error fetching campaigns:', campaignError);
      return new Response(JSON.stringify({ error: 'Failed to fetch campaigns' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (!campaigns || campaigns.length === 0) {
      return new Response(JSON.stringify({ error: 'No active campaign found for this post', postId }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const results: any[] = [];

    for (const campaign of campaigns) {
      // Get connected account
      const { data: account } = await supabaseService
        .from('connected_accounts')
        .select('*')
        .eq('user_id', user.id)
        .eq('platform', campaign.platform)
        .eq('is_active', true)
        .single();

      if (!account) continue;

      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) continue;

        // Check trigger words
        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map((w: string) => w.trim()).filter(Boolean);
        const text = (commentText || '').toLowerCase();
        const isTriggered = triggerWords.length === 0 || triggerWords.some((w: string) => text.includes(w));

        if (!isTriggered) continue;

        // Send DM via comment_id recipient
        const personalizedMessage = (rule.dm_template || '')
          .replace(/\{\{username\}\}/g, `@${username || ''}`)
          .replace(/\{\{comment_text\}\}/g, commentText || '');

        const messageUrl = `https://graph.instagram.com/v23.0/${account.account_id}/messages`;
        const buttonUrl = typeof rule.button_url === 'string' ? rule.button_url.trim() : '';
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

        console.log('Sending auto DM:', { messageUrl, messagePayload });

        const dmResponse = await fetch(messageUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${pageAppToken}` },
          body: JSON.stringify(messagePayload)
        });
        const dmResult = await dmResponse.json();

        // Send comment reply if configured
        let replyResult = null;
        const replyTemplate = rule.reply_template && rule.reply_template.trim() !== '' ? rule.reply_template : 'Check your DM';
        const replyUrl = `https://graph.facebook.com/v23.0/${commentId}/replies`;
        const replyResponse = await fetch(replyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${account.access_token}` },
          body: JSON.stringify({ message: replyTemplate })
        });
        replyResult = await replyResponse.json();

        // Log message
        if (dmResponse.ok) {
          await supabaseService.from('messages').insert({
            campaign_id: campaign.id,
            recipient_id: username || commentId,
            recipient_name: username || '',
            message_text: personalizedMessage,
            comment_id: commentId,
            comment_text: commentText,
            status: 'sent'
          });
        }

        // Log to api_logs
        await supabaseService.from('api_logs').insert({
          user_id: user.id,
          function_name: 'send-auto-dm',
          method: 'POST',
          status_code: dmResponse.status,
          request_body: { commentId, postId, username, commentText, messagePayload },
          response_body: { dm: dmResult, reply: replyResult },
          error_message: dmResponse.ok ? null : `DM failed: ${JSON.stringify(dmResult)}`,
          duration_ms: Date.now(),
        });

        results.push({
          campaign_id: campaign.id,
          rule_id: rule.id,
          dm_sent: dmResponse.ok,
          dm_result: dmResult,
          reply_sent: replyResponse.ok,
          reply_result: replyResult,
        });

        break; // Only first matching rule
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error in send-auto-dm:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
