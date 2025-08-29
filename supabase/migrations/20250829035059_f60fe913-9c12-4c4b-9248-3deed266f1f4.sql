-- Create table for user-specific Facebook app credentials
CREATE TABLE public.user_facebook_apps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  app_id TEXT NOT NULL,
  app_secret TEXT NOT NULL,
  access_token TEXT NOT NULL,
  app_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_facebook_apps ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can create their own Facebook app credentials" 
ON public.user_facebook_apps 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own Facebook app credentials" 
ON public.user_facebook_apps 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own Facebook app credentials" 
ON public.user_facebook_apps 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own Facebook app credentials" 
ON public.user_facebook_apps 
FOR DELETE 
USING (auth.uid() = user_id);

-- Add trigger for timestamp updates
CREATE TRIGGER update_user_facebook_apps_updated_at
BEFORE UPDATE ON public.user_facebook_apps
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();