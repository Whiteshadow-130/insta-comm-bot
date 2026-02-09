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
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  
  try {
    // Initialize Supabase clients
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabaseService = createClient(supabaseUrl, supabaseServiceKey)

    // Get the authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { 
          status: 401, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Create Supabase client with the user's JWT token
    const token = authHeader.replace('Bearer ', '')
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: authHeader
        }
      }
    })

    // Verify the JWT token
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { 
          status: 401, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    if (req.method === 'POST') {
      const body = await req.json()
      const { 
        name, 
        platform, 
        post_url, 
        post_id, 
        template, 
        connected_account_id,
        campaign_type,     // ADDED
        trigger_comment,
        check_follow_status,
        dm_template,
        reply_text,
        button_url
      } = body

      // Validate required fields
      if (!name || !platform || !post_url || !post_id || !template) {
        const errorResp = { 
          error: 'Missing required fields', 
          required: ['name', 'platform', 'post_url', 'post_id', 'template'] 
        }
        await logApiCall(supabaseService, {
          user_id: user.id,
          function_name: 'create-campaign',
          method: 'POST',
          status_code: 400,
          request_body: body,
          response_body: errorResp,
          error_message: 'Missing required fields',
          duration_ms: Date.now() - startTime,
        });
        return new Response(
          JSON.stringify(errorResp),
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      // If connected_account_id is provided, verify it belongs to the user
      if (connected_account_id) {
        const { data: account, error: accountError } = await supabase
          .from('connected_accounts')
          .select('id')
          .eq('id', connected_account_id)
          .eq('user_id', user.id)
          .single()

        if (accountError || !account) {
          console.error('Account validation error:', accountError)
          const errorResp = { error: 'Invalid connected account ID or account does not belong to user' }
          await logApiCall(supabaseService, {
            user_id: user.id,
            function_name: 'create-campaign',
            method: 'POST',
            status_code: 400,
            request_body: body,
            response_body: errorResp,
            error_message: `Invalid connected account: ${accountError?.message || 'Not found'}`,
            duration_ms: Date.now() - startTime,
          });
          return new Response(
            JSON.stringify(errorResp),
            { 
              status: 400, 
              headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
            }
          )
        }
      }

      // Create the campaign
      const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .insert({
          name,
          platform,
          post_url,
          post_id,
          template,
          connected_account_id,
          user_id: user.id,
          status: 'active',
          campaign_type: campaign_type || 'post'  // ADDED: Use provided value or default to 'post'
        })
        .select()
        .single()

      if (campaignError) {
        console.error('Campaign creation error:', campaignError)
        const errorResp = { error: 'Failed to create campaign', details: campaignError.message }
        await logApiCall(supabaseService, {
          user_id: user.id,
          function_name: 'create-campaign',
          method: 'POST',
          status_code: 500,
          request_body: body,
          response_body: errorResp,
          error_message: campaignError.message,
          duration_ms: Date.now() - startTime,
        });
        return new Response(
          JSON.stringify(errorResp),
          { 
            status: 500, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        )
      }

      // Create automation rule if trigger_comment and dm_template are provided
      if (trigger_comment && dm_template) {
        const automationRuleData: any = {
          campaign_id: campaign.id,
          trigger_comment,
          dm_template,
          check_follow_status: check_follow_status !== undefined ? check_follow_status : false,
          is_active: true
        }

        // Add optional fields if provided
        if (reply_text) {
          automationRuleData.reply_text = reply_text
        }
        if (button_url) {
          automationRuleData.button_url = button_url
        }

        const { error: ruleError } = await supabase
          .from('automation_rules')
          .insert(automationRuleData)

        if (ruleError) {
          console.error('Automation rule creation error:', ruleError)
          // Note: Campaign was created, but automation rule failed
          // You might want to delete the campaign here or handle this differently
          const errorResp = { 
            error: 'Campaign created but automation rule failed', 
            details: ruleError.message,
            campaign_id: campaign.id
          }
          await logApiCall(supabaseService, {
            user_id: user.id,
            function_name: 'create-campaign',
            method: 'POST',
            status_code: 500,
            request_body: body,
            response_body: errorResp,
            error_message: `Automation rule error: ${ruleError.message}`,
            duration_ms: Date.now() - startTime,
          });
          return new Response(
            JSON.stringify(errorResp),
            { 
              status: 500, 
              headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
            }
          )
        }
      }

      const successResp = { 
        success: true, 
        campaign,
        message: 'Campaign created successfully' 
      }
      await logApiCall(supabaseService, {
        user_id: user.id,
        function_name: 'create-campaign',
        method: 'POST',
        status_code: 201,
        request_body: body,
        response_body: { success: true, campaign_id: campaign.id },
        duration_ms: Date.now() - startTime,
      });

      return new Response(
        JSON.stringify(successResp),
        { 
          status: 201, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { 
        status: 405, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
