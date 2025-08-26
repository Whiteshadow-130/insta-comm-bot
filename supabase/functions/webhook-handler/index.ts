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
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    )

    // Handle webhook verification for Facebook
    if (req.method === 'GET') {
      const url = new URL(req.url)
      const mode = url.searchParams.get('hub.mode')
      const token = url.searchParams.get('hub.verify_token')
      const challenge = url.searchParams.get('hub.challenge')

      const verifyToken = Deno.env.get('FACEBOOK_VERIFY_TOKEN')

      if (mode === 'subscribe' && token === verifyToken) {
        console.log('Webhook verified successfully')
        return new Response(challenge, { status: 200 })
      } else {
        console.error('Webhook verification failed')
        return new Response('Forbidden', { status: 403 })
      }
    }

    // Handle webhook events
    if (req.method === 'POST') {
      const body = await req.json()
      
      console.log('Webhook received:', JSON.stringify(body, null, 2))

      // Process each entry in the webhook
      for (const entry of body.entry || []) {
        // Handle Facebook/Instagram comments
        if (entry.changes) {
          for (const change of entry.changes) {
            if (change.field === 'comments' && change.value?.item === 'comment') {
              await handleComment(supabase, change.value)
            }
          }
        }
      }

      return new Response('EVENT_RECEIVED', { status: 200 })
    }

    return new Response('Method not allowed', { status: 405 })

  } catch (error) {
    console.error('Error in webhook-handler:', error)
    return new Response('Internal server error', { status: 500 })
  }
})

async function handleComment(supabase: any, commentData: any) {
  try {
    console.log('Processing comment:', commentData)

    const { post_id, comment_id, from, message } = commentData

    // Find campaigns that match this post
    const { data: campaigns, error: campaignError } = await supabase
      .from('campaigns')
      .select(`
        *,
        automation_rules (*)
      `)
      .eq('post_id', post_id)
      .eq('status', 'active')

    if (campaignError) {
      console.error('Error fetching campaigns:', campaignError)
      return
    }

    // Process each campaign's automation rules
    for (const campaign of campaigns || []) {
      for (const rule of campaign.automation_rules || []) {
        if (!rule.is_active) continue

        // Check if comment matches trigger
        const triggerWords = rule.trigger_comment.toLowerCase().split(',').map((word: string) => word.trim())
        const commentText = (message || '').toLowerCase()

        const isTriggered = triggerWords.some((word: string) => 
          commentText.includes(word)
        )

        if (isTriggered) {
          console.log(`Comment triggered automation rule: ${rule.trigger_comment}`)
          
          // Check if we should verify follower status
          if (rule.check_follow_status) {
            const isFollowing = await checkFollowerStatus(
              supabase, 
              campaign.platform, 
              from.id, 
              campaign.user_id
            )
            
            if (!isFollowing) {
              console.log(`User ${from.id} is not following, skipping DM`)
              continue
            }
          }

          // Send DM
          await sendDirectMessage(
            supabase, 
            campaign, 
            from, 
            rule.dm_template,
            comment_id,
            commentText
          )
        }
      }
    }

  } catch (error) {
    console.error('Error handling comment:', error)
  }
}

async function checkFollowerStatus(supabase: any, platform: string, userId: string, campaignUserId: string) {
  try {
    // Get connected account for this user and platform
    const { data: account, error } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaignUserId)
      .eq('platform', platform)
      .eq('is_active', true)
      .single()

    if (error || !account) {
      console.error('Connected account not found')
      return false
    }

    // Check follower status via Graph API
    if (platform === 'instagram') {
      const response = await fetch(
        `https://graph.facebook.com/${account.account_id}/followers?user_id=${userId}&access_token=${account.access_token}`
      )
      const data = await response.json()
      return data.data && data.data.length > 0
    } else if (platform === 'facebook') {
      // For Facebook, check if user likes the page
      const response = await fetch(
        `https://graph.facebook.com/${userId}/likes/${account.page_id}?access_token=${account.access_token}`
      )
      return response.status === 200
    }

    return false
  } catch (error) {
    console.error('Error checking follower status:', error)
    return false // Fail safe - don't send if we can't verify
  }
}

async function sendDirectMessage(
  supabase: any, 
  campaign: any, 
  recipient: any, 
  template: string,
  commentId: string,
  commentText: string
) {
  try {
    // Get connected account
    const { data: account, error: accountError } = await supabase
      .from('connected_accounts')
      .select('*')
      .eq('user_id', campaign.user_id)
      .eq('platform', campaign.platform)
      .eq('is_active', true)
      .single()

    if (accountError || !account) {
      console.error('Connected account not found for DM sending')
      return
    }

    // Personalize message template
    const personalizedMessage = template
      .replace(/\{\{username\}\}/g, recipient.name || 'there')
      .replace(/\{\{comment\}\}/g, commentText)

    // Send DM via Graph API
    let messageUrl = ''
    let messagePayload = {}

    if (campaign.platform === 'instagram') {
      messageUrl = `https://graph.facebook.com/v18.0/${account.account_id}/messages`
      messagePayload = {
        recipient: { id: recipient.id },
        message: { text: personalizedMessage },
        access_token: account.access_token
      }
    } else if (campaign.platform === 'facebook') {
      messageUrl = `https://graph.facebook.com/v18.0/${account.page_id}/messages`
      messagePayload = {
        recipient: { id: recipient.id },
        message: { text: personalizedMessage },
        access_token: account.access_token
      }
    }

    const response = await fetch(messageUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messagePayload)
    })

    const result = await response.json()

    if (response.ok) {
      // Log successful message
      const { error: logError } = await supabase
        .from('messages')
        .insert({
          campaign_id: campaign.id,
          recipient_id: recipient.id,
          recipient_name: recipient.name,
          message_text: personalizedMessage,
          comment_id: commentId,
          comment_text: commentText,
          status: 'sent'
        })

      if (logError) {
        console.error('Error logging message:', logError)
      } else {
        console.log(`DM sent successfully to ${recipient.name}`)
      }
    } else {
      console.error('Failed to send DM:', result)
      
      // Log failed message
      await supabase
        .from('messages')
        .insert({
          campaign_id: campaign.id,
          recipient_id: recipient.id,
          recipient_name: recipient.name,
          message_text: personalizedMessage,
          comment_id: commentId,
          comment_text: commentText,
          status: 'failed'
        })
    }

  } catch (error) {
    console.error('Error sending DM:', error)
  }
}