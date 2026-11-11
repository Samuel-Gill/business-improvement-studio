-- Account resets: administrator audit events and server-enforced temporary-password restrictions.
-- No existing passwords, profiles, company memberships or assessments are changed by this migration.
CREATE TABLE IF NOT EXISTS public.client_password_reset_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  administrator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL CHECK(status IN ('started','succeeded','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS client_password_resets_by_client
  ON public.client_password_reset_events(client_id,created_at DESC);
ALTER TABLE public.client_password_reset_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_password_reset_events FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.client_password_reset_events TO service_role;
-- The Edge Function uses the Supabase service-role key; regular clients have no table privileges.

-- Password-reset-required is stored in Auth APP metadata, which end users cannot set/clear.
-- Honor it in existing RLS checks so a temporary-password login cannot read or edit
-- standard assessment data until the client chooses their own replacement password.
CREATE OR REPLACE FUNCTION private.account_active(p_user_id uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id=p.id
    WHERE p.id=p_user_id AND p.is_active
      AND coalesce(u.raw_app_meta_data->>'tsg_password_reset_required','false') <> 'true'
  );
$$;
REVOKE ALL ON FUNCTION private.account_active(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.account_active(uuid) TO authenticated;
