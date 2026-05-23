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

    const { postId, accessToken } = await req.json();

    if (!postId || !accessToken) {
      return new Response(JSON.stringify({ error: 'Missing postId or accessToken' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Debug helpers
    const tokenPreview = `${accessToken.substring(0, 8)}...${accessToken.substring(accessToken.length - 4)} (len=${accessToken.length})`;
    const debug: any = { postId, tokenPreview, steps: [] };

    // 1) Inspect token (type, app, expiry, scopes)
    try {
      const debugTokenUrl = `https://graph.facebook.com/v21.0/debug_token?input_token=${accessToken}&access_token=${accessToken}`;
      const dbgRes = await fetch(debugTokenUrl);
      const dbgJson = await dbgRes.json();
      debug.token_info = dbgJson?.data ?? dbgJson;
      console.log('[fetch-comments] debug_token:', JSON.stringify(dbgJson));
    } catch (e) {
      debug.token_info_error = (e as Error).message;
    }

    // 2) Inspect post (owner, media_type, comments_count)
    try {
      const postInfoUrl = `https://graph.facebook.com/v21.0/${postId}?fields=id,media_type,media_product_type,comments_count,timestamp,owner,username,permalink&access_token=${accessToken}`;
      const piRes = await fetch(postInfoUrl);
      const piJson = await piRes.json();
      debug.post_info = piJson;
      console.log('[fetch-comments] post_info:', JSON.stringify(piJson));
    } catch (e) {
      debug.post_info_error = (e as Error).message;
    }

    // 3) Fetch comments
    const url = `https://graph.facebook.com/v21.0/${postId}/comments?fields=id,text,username,timestamp&access_token=${accessToken}`;
    console.log(`[fetch-comments] GET ${url.replace(accessToken, tokenPreview)}`);

    const response = await fetch(url);
    const data = await response.json();
    debug.graph_status = response.status;
    debug.graph_response = data;
    console.log('[fetch-comments] graph response status:', response.status, 'body:', JSON.stringify(data));

    if (!response.ok) {
      console.error('[fetch-comments] Graph API error:', data);
      return new Response(JSON.stringify({ error: 'Failed to fetch comments from Instagram', debug }), {
        status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const comments = data.data || [];
    console.log(`[fetch-comments] Fetched ${comments.length} comments for post ${postId}`);

    // Upsert comments into database
    let inserted = 0;
    const upsertErrors: any[] = [];
    for (const comment of comments) {
      const { error } = await supabaseService
        .from('comments')
        .upsert({
          instagram_comment_id: comment.id,
          post_id: postId,
          username: comment.username || 'unknown',
          comment_text: comment.text || '',
          comment_timestamp: comment.timestamp || null,
          user_id: user.id,
        }, { onConflict: 'instagram_comment_id' });

      if (error) {
        console.error('[fetch-comments] upsert error:', error);
        upsertErrors.push(error);
      } else {
        inserted++;
      }
    }
    debug.upsert_errors = upsertErrors;

    return new Response(JSON.stringify({
      success: true,
      total_fetched: comments.length,
      total_stored: inserted,
      comments,
      debug,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Error in fetch-comments:', error);
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
