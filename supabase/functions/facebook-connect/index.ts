import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface FacebookUserResponse {
  id: string
  name: string
  error?: { message: string }
  accounts?: {
    data: Array<{
      id: string
      name: string
      access_token: string
      category: string
    }>
  }
}

Deno.serve(async (req): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const facebookAppId = Deno.env.get('FACEBOOK_APP_ID')
    
    if (!facebookAppId) {
      throw new Error('Facebook App ID not configured')
    }

    // If this is a GET request, return the OAuth URL
    if (req.method === 'GET' || req.method === 'POST') {
      let requestBody = {}
      
      // Only try to parse JSON if there's a body
      if (req.method === 'POST') {
        try {
          const text = await req.text()
          requestBody = text ? JSON.parse(text) : {}
        } catch (e) {
          // If parsing fails, assume empty body
          requestBody = {}
        }
      }
      
      // If no userAccessToken provided, return the auth URL for OAuth flow
      if (!(requestBody as any).userAccessToken) {
        const redirectUri = encodeURIComponent(`${url.origin}/auth/facebook/callback`)
        const scope = 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_manage_comments'
        
        const authUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${facebookAppId}&redirect_uri=${redirectUri}&scope=${scope}&response_type=code`
        
        return new Response(
          JSON.stringify({ authUrl }),
          { 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200 
          }
        )
      }

      // Continue with existing logic if userAccessToken is provided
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

      const { userAccessToken } = requestBody as any

      // Get user info and pages from Facebook Graph API
      const userResponse = await fetch(
        `https://graph.facebook.com/me?fields=id,name&access_token=${userAccessToken}`
      )
      const userData: FacebookUserResponse = await userResponse.json()

      // Get user's Facebook pages
      const pagesResponse = await fetch(
        `https://graph.facebook.com/me/accounts?access_token=${userAccessToken}`
      )
      const pagesData = await pagesResponse.json()

      // Store connected accounts in database
      const connectedAccounts = []

      for (const page of pagesData.data || []) {
        if (page.access_token) {
          const { data, error } = await supabase
            .from('connected_accounts')
            .upsert({
              user_id: user.id,
              platform: 'facebook',
              account_id: page.id,
              account_name: page.name,
              access_token: page.access_token,
              page_id: page.id,
            }, {
              onConflict: 'user_id,platform,account_id'
            })
            .select()

          if (error) {
            console.error('Error storing connected account:', error)
          } else {
            connectedAccounts.push(data[0])
          }
        }
      }

      // Also get Instagram accounts connected to Facebook pages
      for (const page of pagesData.data || []) {
        try {
          const igResponse = await fetch(
            `https://graph.facebook.com/${page.id}?fields=instagram_business_account&access_token=${page.access_token}`
          )
          const igData = await igResponse.json()

          if (igData.instagram_business_account) {
            const igAccountResponse = await fetch(
              `https://graph.facebook.com/${igData.instagram_business_account.id}?fields=id,name,username&access_token=${page.access_token}`
            )
            const igAccountData = await igAccountResponse.json()

            const { data, error } = await supabase
              .from('connected_accounts')
              .upsert({
                user_id: user.id,
                platform: 'instagram',
                account_id: igAccountData.id,
                account_name: `@${igAccountData.username}`,
                access_token: page.access_token,
                page_id: page.id,
              }, {
                onConflict: 'user_id,platform,account_id'
              })
              .select()

            if (error) {
              console.error('Error storing Instagram account:', error)
            } else {
              connectedAccounts.push(data[0])
            }
          }
        } catch (igError) {
          console.error('Error fetching Instagram account:', igError)
        }
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Accounts connected successfully',
          accounts: connectedAccounts
        }),
        { 
          headers: { 
            ...corsHeaders, 
            'Content-Type': 'application/json' 
          } 
        }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 405 }
    )
  } catch (error) {
    console.error('Error in facebook-connect:', error)
    return new Response(
      JSON.stringify({ 
        error: (error as Error).message || 'Internal server error' 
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