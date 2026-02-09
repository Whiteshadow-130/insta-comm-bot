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

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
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
      console.error('Auth error:', authError)
      throw new Error('Invalid authorization')
    }

    const requestBody = await req.json()
    const { facebookAppId } = requestBody

    if (!facebookAppId) {
      throw new Error('Facebook App ID is required')
    }

    console.log('Looking for app:', { userId: user.id, facebookAppId })

    // Get user's Facebook app credentials
    const { data: userApp, error: appError } = await supabase
      .from('user_facebook_apps')
      .select('*')
      .eq('user_id', user.id)
      .eq('app_id', facebookAppId)
      .eq('is_active', true)
      .single()

    console.log('Query result:', { userApp, appError })

    if (appError || !userApp) {
      console.error('App lookup failed:', { appError, userApp, userId: user.id, facebookAppId })
      throw new Error('Facebook app credentials not found or invalid')
    }

    // Use the user's access token to get their Facebook pages
    const userResponse = await fetch(
      `https://graph.facebook.com/me?fields=id,name&access_token=${userApp.access_token}`
    )
    const userData: FacebookUserResponse = await userResponse.json()

    if (userData.error) {
      throw new Error(`Facebook API error: ${userData.error.message}`)
    }

    // Get user's Facebook pages
    const pagesResponse = await fetch(
      `https://graph.facebook.com/me/accounts?access_token=${userApp.access_token}`
    )
    const pagesData = await pagesResponse.json()

    if (pagesData.error) {
      throw new Error(`Facebook Pages API error: ${pagesData.error.message}`)
    }

    // Store connected accounts in database
    const connectedAccounts = []

    for (const page of pagesData.data || []) {
      // Check if this is a valid page/account
      if (page.access_token) {
        // Insert or update connected account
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

          if (!igAccountData.error) {
            // Store Instagram account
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
        }
      } catch (igError) {
        console.error('Error fetching Instagram account:', igError)
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Accounts connected successfully',
        accounts: connectedAccounts,
        totalAccounts: connectedAccounts.length
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    )

  } catch (error) {
    console.error('Error in user-facebook-connect:', error)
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