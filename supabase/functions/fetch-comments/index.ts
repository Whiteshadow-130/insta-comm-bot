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

    // Fetch comments from Instagram Graph API
    const url = `https://graph.facebook.com/v21.0/${postId}/comments?fields=id,text,username,timestamp&access_token=${accessToken}`;
    console.log(`Fetching comments for post ${postId}`);

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
      console.error('Graph API error:', data);
      return new Response(JSON.stringify({ error: 'Failed to fetch comments from Instagram', details: data }), {
        status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const comments = data.data || [];
    console.log(`Fetched ${comments.length} comments for post ${postId}`);

    // Upsert comments into database
    let inserted = 0;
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
        console.error('Error upserting comment:', error);
      } else {
        inserted++;
      }
    }

    return new Response(JSON.stringify({
      success: true,
      total_fetched: comments.length,
      total_stored: inserted,
      comments: comments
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
