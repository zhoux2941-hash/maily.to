-- Create mail_versions table for version history and rollback support
CREATE TABLE mail_versions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mail_id UUID NOT NULL REFERENCES mails(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content JSONB NOT NULL,
  preview_text TEXT,
  change_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(mail_id, version_number)
);

CREATE INDEX idx_mail_versions_mail_id ON mail_versions(mail_id, created_at DESC);

-- Enable RLS (Row Level Security)
ALTER TABLE mail_versions ENABLE ROW LEVEL SECURITY;

-- Users can only see their own versions
CREATE POLICY "Users can view own versions"
  ON mail_versions FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only insert versions for their own templates
CREATE POLICY "Users can insert own versions"
  ON mail_versions FOR INSERT
  WITH CHECK (auth.uid() = user_id);
