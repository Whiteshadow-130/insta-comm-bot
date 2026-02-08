
-- Create api_logs table for storing edge function activity logs
CREATE TABLE public.api_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  function_name TEXT NOT NULL,
  method TEXT NOT NULL DEFAULT 'POST',
  status_code INTEGER NOT NULL DEFAULT 200,
  request_body JSONB,
  response_body JSONB,
  error_message TEXT,
  ip_address TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.api_logs ENABLE ROW LEVEL SECURITY;

-- Users can only view their own logs
CREATE POLICY "Users can view their own api logs"
  ON public.api_logs FOR SELECT
  USING (auth.uid() = user_id);

-- Service role inserts logs (edge functions use service role)
CREATE POLICY "Service role can insert api logs"
  ON public.api_logs FOR INSERT
  WITH CHECK (true);

-- Index for fast user lookups
CREATE INDEX idx_api_logs_user_id ON public.api_logs(user_id);
CREATE INDEX idx_api_logs_created_at ON public.api_logs(created_at DESC);
CREATE INDEX idx_api_logs_function_name ON public.api_logs(function_name);
