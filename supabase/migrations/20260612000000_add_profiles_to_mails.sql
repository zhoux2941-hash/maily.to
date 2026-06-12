-- Add profiles JSONB column to mails table for storing test data profiles
ALTER TABLE public.mails
  ADD COLUMN profiles JSONB DEFAULT NULL;

COMMENT ON COLUMN public.mails.profiles IS
  'Array of test data profiles for template preview/send.';
