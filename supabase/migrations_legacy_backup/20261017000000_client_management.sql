-- TSG client lifecycle: existing client accounts remain active after upgrade.
-- This migration is additive; never delete historical submissions or stored reports.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS tsg_profiles_active ON public.profiles(is_active) WHERE role='client';

-- SECURITY DEFINER helpers avoid recursion when profile RLS refers to itself.
CREATE OR REPLACE FUNCTION private.account_active(p_user_id uuid DEFAULT auth.uid()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_user_id AND p.is_active);
$$;
REVOKE ALL ON FUNCTION private.account_active(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.account_active(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION private.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS(SELECT 1 FROM public.profiles p
    WHERE p.id=(SELECT auth.uid()) AND p.role='admin' AND p.is_active);
$$;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- Inactive users may read their own (limited) profile so the app can sign them out;
-- all business data is denied regardless of any still-valid access JWT.
DROP POLICY IF EXISTS "view profile when self or admin" ON public.profiles;
CREATE POLICY "view profile when self or admin" ON public.profiles FOR SELECT TO authenticated
  USING (id=(SELECT auth.uid()) OR (SELECT private.is_admin()));
DROP POLICY IF EXISTS "assessments select owner or admin" ON public.assessments;
CREATE POLICY "assessments select owner or admin" ON public.assessments FOR SELECT TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())) OR (SELECT private.is_admin()));
DROP POLICY IF EXISTS "assessments insert owner" ON public.assessments;
CREATE POLICY "assessments insert owner" ON public.assessments FOR INSERT TO authenticated
  WITH CHECK (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()));
DROP POLICY IF EXISTS "assessments update draft or admin" ON public.assessments;
CREATE POLICY "assessments update draft or admin" ON public.assessments FOR UPDATE TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND stage='draft' AND (SELECT private.account_active())) OR (SELECT private.is_admin()))
  WITH CHECK ((owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())) OR (SELECT private.is_admin()));
DROP POLICY IF EXISTS "assessments delete draft or admin" ON public.assessments;
CREATE POLICY "assessments delete draft or admin" ON public.assessments FOR DELETE TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND stage='draft' AND (SELECT private.account_active())) OR (SELECT private.is_admin()));

DROP POLICY IF EXISTS "Organization owner can read" ON public.organization_profiles;
CREATE POLICY "Organization owner can read" ON public.organization_profiles FOR SELECT TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())) OR (SELECT private.is_admin()));
DROP POLICY IF EXISTS "Organization owner can create" ON public.organization_profiles;
CREATE POLICY "Organization owner can create" ON public.organization_profiles FOR INSERT TO authenticated
  WITH CHECK (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()));
DROP POLICY IF EXISTS "Organization owner can edit" ON public.organization_profiles;
CREATE POLICY "Organization owner can edit" ON public.organization_profiles FOR UPDATE TO authenticated
  USING (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()))
  WITH CHECK (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()));

DROP POLICY IF EXISTS "reports read released owner or admin" ON public.reports;
CREATE POLICY "reports read released owner or admin" ON public.reports FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()) AND EXISTS (
    SELECT 1 FROM public.assessments a WHERE a.id=assessment_id AND a.owner_id=(SELECT auth.uid())
    AND a.stage='submitted' AND a.review_status='ready')));
DROP POLICY IF EXISTS "deliveries read owner or admin" ON public.report_deliveries;
CREATE POLICY "deliveries read owner or admin" ON public.report_deliveries FOR SELECT TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())) OR (SELECT private.is_admin()));
DROP POLICY IF EXISTS "storage view released owner or admin" ON storage.objects;
CREATE POLICY "storage view released owner or admin" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='assessment-reports' AND EXISTS (
    SELECT 1 FROM public.reports r JOIN public.assessments a ON a.id=r.assessment_id
    WHERE r.storage_path=name AND ((SELECT private.is_admin()) OR
      (r.owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())
       AND a.owner_id=(SELECT auth.uid()) AND a.stage='submitted' AND a.review_status='ready'))));

DROP POLICY IF EXISTS "questions read assigned domains" ON public.question_bank;
CREATE POLICY "questions read assigned domains" ON public.question_bank FOR SELECT TO authenticated
USING ((SELECT private.is_admin()) OR ((SELECT private.account_active()) AND active AND EXISTS (
  SELECT 1 FROM public.assessment_domains d WHERE d.id=content->>'domain' AND d.active
    AND (NOT EXISTS (SELECT 1 FROM public.client_assessment_scopes s WHERE s.owner_id=(SELECT auth.uid()))
         OR EXISTS (SELECT 1 FROM public.client_assessment_scopes s
                    WHERE s.owner_id=(SELECT auth.uid()) AND d.id=ANY(s.domain_ids)))
)));

DROP POLICY IF EXISTS "assessment domains read" ON public.assessment_domains;
CREATE POLICY "assessment domains read" ON public.assessment_domains FOR SELECT TO authenticated USING ((SELECT private.account_active()));
DROP POLICY IF EXISTS "process types read" ON public.process_types;
CREATE POLICY "process types read" ON public.process_types FOR SELECT TO authenticated USING ((SELECT private.account_active()));
DROP POLICY IF EXISTS "process catalog read" ON public.process_catalog;
CREATE POLICY "process catalog read" ON public.process_catalog FOR SELECT TO authenticated USING ((SELECT private.account_active()));
DROP POLICY IF EXISTS "client scope read self or admin" ON public.client_assessment_scopes;
CREATE POLICY "client scope read self or admin" ON public.client_assessment_scopes FOR SELECT TO authenticated
  USING ((owner_id=(SELECT auth.uid()) AND (SELECT private.account_active())) OR (SELECT private.is_admin()));

-- No client UPDATE privilege on profiles.is_active; server-side service role only.
-- New signed URLs are no longer issued by the app. Previously issued links may
-- survive until their original short (60 second) expiration; see setup guide.
