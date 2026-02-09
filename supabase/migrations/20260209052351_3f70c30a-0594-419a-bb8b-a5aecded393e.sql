-- Add campaign_type to campaigns (post, reel, story)
ALTER TABLE public.campaigns 
ADD COLUMN campaign_type text NOT NULL DEFAULT 'post';

-- Add button_url to automation_rules for story button template replies
ALTER TABLE public.automation_rules 
ADD COLUMN button_url text DEFAULT NULL;

-- Add reply_text to automation_rules for story button template text
ALTER TABLE public.automation_rules 
ADD COLUMN reply_text text DEFAULT NULL;