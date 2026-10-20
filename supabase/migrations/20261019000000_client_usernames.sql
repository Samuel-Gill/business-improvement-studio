-- TSG username sign-in: additive migration; preserves all existing email-based accounts.
-- Run once in Supabase SQL Editor BEFORE deploying the new Edge Function/frontend.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_name text;

-- Usernames are admin-chosen, case-insensitive, and unique across client accounts.
CREATE UNIQUE INDEX IF NOT EXISTS tsg_profiles_username_unique_ci
  ON public.profiles (lower(username)) WHERE username IS NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='public.profiles'::regclass AND conname='tsg_profiles_username_format') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT tsg_profiles_username_format
      CHECK (username IS NULL OR username ~ '^[A-Z][A-Z0-9_-]{2,31}$');
  END IF;
END $$;

-- The existing SELECT-only profile permissions and RLS remain in force.
-- No client can write usernames, roles, passwords or account statuses from the browser.
-- Passwords continue to be stored solely in Supabase Auth.
