-- Create function to schedule auto-sync of posts every 12 hours
CREATE OR REPLACE FUNCTION public.auto_sync_posts()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    account_record RECORD;
BEGIN
    -- Loop through all active connected accounts
    FOR account_record IN 
        SELECT id, user_id FROM connected_accounts 
        WHERE is_active = true
    LOOP
        -- This would trigger the fetch-posts function
        -- In a real implementation, you'd use pg_net to call the edge function
        RAISE NOTICE 'Auto-sync triggered for account: %', account_record.id;
    END LOOP;
END;
$$;

-- Create a function to be called by cron for auto-sync
-- Note: This requires pg_cron extension to be enabled
-- The actual cron job would be: 
-- SELECT cron.schedule('auto-sync-posts', '0 */12 * * *', 'SELECT public.auto_sync_posts();');

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_social_posts_connected_account_created 
ON social_posts(connected_account_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_campaigns_user_status 
ON campaigns(user_id, status);

CREATE INDEX IF NOT EXISTS idx_automation_rules_campaign_active 
ON automation_rules(campaign_id, is_active);