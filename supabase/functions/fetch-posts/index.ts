import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function logApiCall(supabaseService: any, logData: {
  user_id: string;
  function_name: string;
  method: string;
  status_code: number;
  request_body?: any;
  response_body?: any;
  error_message?: string;
  duration_ms?: number;
}) {
  try {
    await supabaseService.from('api_logs').insert(logData);
  } catch (e) {
    console.error('Failed to write api log:', e);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const startTime = Date.now();

  try {
    const supabaseService = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Check if this is a cron job call (no auth header) or user call
    const authHeader = req.headers.get('Authorization')
    let userId: string | null = null;
    let isCronJob = false;

    if (authHeader && !authHeader.includes(Deno.env.get('SUPABASE_ANON_KEY') ?? 'NONE')) {
      // User-initiated call - verify JWT
      const { data: { user }, error: authError } = await supabaseService.auth.getUser(
        authHeader.replace('Bearer ', '')
      )
      if (authError || !user) {
        throw new Error('Invalid authorization')
      }
      userId = user.id;
    } else {
      // Cron job call - process all active accounts
      isCronJob = true;
      console.log('Cron job triggered: fetching posts for all active accounts');
    }

    if (isCronJob) {
      // Fetch all active connected accounts
      const { data: accounts, error: accountsError } = await supabaseService
        .from('connected_accounts')
        .select('*')
        .eq('is_active', true)

      if (accountsError) {
        console.error('Error fetching accounts:', accountsError);
        throw new Error('Failed to fetch accounts');
      }

      console.log(`Cron: Processing ${accounts?.length || 0} active accounts`);
      let totalPosts = 0;

      for (const account of accounts || []) {
        try {
          const posts = await fetchPostsForAccount(account);
          const stored = await storePosts(supabaseService, account, posts);
          totalPosts += stored;

          await logApiCall(supabaseService, {
            user_id: account.user_id,
            function_name: 'fetch-posts',
            method: 'CRON',
            status_code: 200,
            request_body: { account_id: account.id, cron: true },
            response_body: { posts_fetched: posts.length, posts_stored: stored },
            duration_ms: Date.now() - startTime,
          });
        } catch (e) {
          console.error(`Error processing account ${account.id}:`, e);
          await logApiCall(supabaseService, {
            user_id: account.user_id,
            function_name: 'fetch-posts',
            method: 'CRON',
            status_code: 500,
            request_body: { account_id: account.id, cron: true },
            error_message: e.message,
            duration_ms: Date.now() - startTime,
          });
        }
      }

      return new Response(
        JSON.stringify({ success: true, total_posts: totalPosts, accounts_processed: accounts?.length || 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // User-initiated: fetch for specific account
    const { accountId } = await req.json()
    console.log('Fetching posts for account:', { accountId, userId })

    const { data: account } = await supabaseService
  .from('connected_accounts')
  .select('id')
  .eq('id', connected_account_id)
  .eq('user_id', user.id)
  .single()

if (!account) {
  return new Response(
    JSON.stringify({ error: 'Invalid connected account ID' }),
    { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
}


    if (accountError || !account) {
      await logApiCall(supabaseService, {
        user_id: userId!,
        function_name: 'fetch-posts',
        method: 'POST',
        status_code: 404,
        request_body: { accountId },
        error_message: 'Connected account not found',
        duration_ms: Date.now() - startTime,
      });
      throw new Error('Connected account not found')
    }

    const posts = await fetchPostsForAccount(account);
    const storedCount = await storePosts(supabaseService, account, posts);

    await logApiCall(supabaseService, {
      user_id: userId!,
      function_name: 'fetch-posts',
      method: 'POST',
      status_code: 200,
      request_body: { accountId },
      response_body: { posts_fetched: posts.length, posts_stored: storedCount },
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ success: true, posts_fetched: posts.length, total: storedCount }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in fetch-posts:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})

async function fetchPostsForAccount(account: any) {
  let posts: any[] = [];

  if (account.platform === 'facebook') {
    const response = await fetch(
      `https://graph.facebook.com/${account.account_id}/posts?fields=id,message,created_time,permalink_url,full_picture&limit=50&access_token=${account.access_token}`
    )
    const data = await response.json()
    if (data.error) throw new Error(`Facebook API error: ${data.error.message}`)
    posts = data.data?.map((post: any) => ({
      platform: 'facebook', post_id: post.id, post_url: post.permalink_url,
      post_content: post.message || '', post_image_url: post.full_picture || null,
      created_at: post.created_time,
    })) || []
  } else if (account.platform === 'instagram') {
    const response = await fetch(
      `https://graph.facebook.com/${account.account_id}/media?fields=id,caption,media_type,media_url,permalink,timestamp&limit=50&access_token=${account.access_token}`
    )
    const data = await response.json()
    if (data.error) throw new Error(`Instagram API error: ${data.error.message}`)
    posts = data.data?.map((post: any) => ({
      platform: 'instagram', post_id: post.id, post_url: post.permalink,
      post_content: post.caption || '',
      post_image_url: post.media_type === 'IMAGE' ? post.media_url : null,
      created_at: post.timestamp,
    })) || []
  }

  console.log(`Fetched ${posts.length} posts from ${account.platform} for account ${account.id}`);
  return posts;
}

async function storePosts(supabaseService: any, account: any, posts: any[]) {
  let count = 0;
  for (const post of posts) {
    const { error } = await supabaseService
      .from('social_posts')
      .upsert({
        user_id: account.user_id,
        connected_account_id: account.id,
        ...post,
      }, { onConflict: 'connected_account_id,post_id' })

    if (!error) count++;
    else console.error('Error storing post:', error);
  }
  return count;
}
