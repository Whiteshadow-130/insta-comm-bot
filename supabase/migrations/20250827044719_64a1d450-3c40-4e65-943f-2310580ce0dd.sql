-- Fix the foreign key relationship between connected_accounts and campaigns
-- Add the missing foreign key column to campaigns table
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS connected_account_id UUID REFERENCES connected_accounts(id);

-- Create an index for better performance
CREATE INDEX IF NOT EXISTS idx_campaigns_connected_account_id ON campaigns(connected_account_id);

-- Also add the missing foreign key to social_posts if it doesn't exist
ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS connected_account_id UUID REFERENCES connected_accounts(id);

-- Create an index for social_posts as well
CREATE INDEX IF NOT EXISTS idx_social_posts_connected_account_id ON social_posts(connected_account_id);