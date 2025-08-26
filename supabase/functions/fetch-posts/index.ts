import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    )

    // Get the authorization header and verify the user
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('No authorization header')
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    )

    if (authError || !user) {
      throw new Error('Invalid authorization')
    }

    const { accountId } = await req.json()

    // Get connected account details
    const { data: account, error: accountError } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('id', accountId)
      .eq('user_id', user.id)
      .single()

    if (accountError || !account) {
      throw new Error('Connected account not found')
    }

    let posts = []

    if (account.platform === 'facebook') {
      // Fetch Facebook posts
      const response = await fetch(
        `https://graph.facebook.com/${account.account_id}/posts?fields=id,message,created_time,permalink_url,full_picture&limit=50&access_token=${account.access_token}`
      )
      const data = await response.json()
      
      posts = data.data?.map((post: any) => ({
        platform: 'facebook',
        post_id: post.id,
        post_url: post.permalink_url,
        post_content: post.message || '',
        post_image_url: post.full_picture || null,
        created_at: post.created_time,
      })) || []

    } else if (account.platform === 'instagram') {
      // Fetch Instagram posts
      const response = await fetch(
        `https://graph.facebook.com/${account.account_id}/media?fields=id,caption,media_type,media_url,permalink,timestamp&limit=50&access_token=${account.access_token}`
      )
      const data = await response.json()
      
      posts = data.data?.map((post: any) => ({
        platform: 'instagram',
        post_id: post.id,
        post_url: post.permalink,
        post_content: post.caption || '',
        post_image_url: post.media_type === 'IMAGE' ? post.media_url : null,
        created_at: post.timestamp,
      })) || []
    }

    // Store posts in database
    const storedPosts = []
    for (const post of posts) {
      const { data, error } = await supabase
        .from('social_posts')
        .upsert({
          user_id: user.id,
          connected_account_id: account.id,
          ...post,
        }, {
          onConflict: 'connected_account_id,post_id'
        })
        .select()

      if (error) {
        console.error('Error storing post:', error)
      } else {
        storedPosts.push(data[0])
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        posts: storedPosts,
        total: storedPosts.length
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    )

  } catch (error) {
    console.error('Error in fetch-posts:', error)
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Internal server error' 
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        }, 
        status: 500 
      }
    )
  }
})