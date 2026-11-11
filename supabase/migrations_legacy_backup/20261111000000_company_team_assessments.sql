-- Organization-based assessments. Legacy account-level assessments, profiles and reports stay untouched.
-- Apply after 20261110000000_manage_all_assessment_areas.sql.
CREATE TABLE public.client_organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  industry text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX unique_client_organization_name ON public.client_organizations(lower(btrim(name)));
CREATE TABLE public.organization_memberships (
  organization_id uuid NOT NULL REFERENCES public.client_organizations(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE RESTRICT,
  member_role text NOT NULL CHECK (member_role IN ('company_admin','contributor')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id,user_id)
);
CREATE UNIQUE INDEX one_company_admin_per_organization ON public.organization_memberships(organization_id) WHERE member_role='company_admin';
CREATE TABLE public.organization_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.client_organizations(id),
  authorized_by uuid NOT NULL REFERENCES auth.users(id),
  authorized_at timestamptz NOT NULL DEFAULT now(),
  notice_version text NOT NULL,
  UNIQUE(organization_id,notice_version,authorized_by)
);
CREATE TABLE public.organization_assessment_cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.client_organizations(id),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 2 AND 120),
  status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','submitted')),
  final_assessment_id uuid UNIQUE REFERENCES public.assessments(id) DEFERRABLE INITIALLY DEFERRED,
  submitted_at timestamptz,
  submitted_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.organization_assessment_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES public.organization_assessment_cycles(id),
  owner_id uuid NOT NULL REFERENCES auth.users(id),
  domain_id text NOT NULL REFERENCES public.assessment_domains(id),
  question_snapshot jsonb NOT NULL CHECK (jsonb_typeof(question_snapshot)='array' AND jsonb_array_length(question_snapshot)>0),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(answers)='object'),
  status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted')),
  submitted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(cycle_id,domain_id)
);
CREATE INDEX organization_sections_owner_idx ON public.organization_assessment_sections(owner_id,status);
CREATE INDEX organization_cycles_org_idx ON public.organization_assessment_cycles(organization_id,created_at DESC);

ALTER TABLE public.client_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_assessment_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_assessment_sections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.client_organizations,public.organization_memberships,public.organization_authorizations,
  public.organization_assessment_cycles,public.organization_assessment_sections FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.client_organizations,public.organization_memberships,public.organization_authorizations,
  public.organization_assessment_cycles,public.organization_assessment_sections TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.client_organizations,public.organization_memberships,
  public.organization_authorizations,public.organization_assessment_cycles,public.organization_assessment_sections TO service_role;
-- All writes occur through server-validated SECURITY DEFINER RPCs; no client table-write grants.

CREATE FUNCTION private.is_company_member(p_organization uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization AND m.user_id=(SELECT auth.uid()) AND p.is_active);
$$;
CREATE FUNCTION private.is_company_admin(p_organization uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization AND m.user_id=(SELECT auth.uid()) AND m.member_role='company_admin' AND p.is_active);
$$;
REVOKE ALL ON FUNCTION private.is_company_member(uuid),private.is_company_admin(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_company_member(uuid),private.is_company_admin(uuid) TO authenticated;

CREATE POLICY "members view own organization" ON public.client_organizations FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (SELECT private.is_company_member(id)));
CREATE POLICY "members view organization team" ON public.organization_memberships FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR user_id=(SELECT auth.uid()) OR (SELECT private.is_company_admin(organization_id)));
CREATE POLICY "organization authorization visibility" ON public.organization_authorizations FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (SELECT private.is_company_admin(organization_id)));
CREATE POLICY "members view assessment cycles" ON public.organization_assessment_cycles FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (SELECT private.is_company_member(organization_id)));
CREATE POLICY "team sections restricted" ON public.organization_assessment_sections FOR SELECT TO authenticated
  USING ((SELECT private.is_admin()) OR (owner_id=(SELECT auth.uid()) AND (SELECT private.account_active()))
    OR EXISTS(SELECT 1 FROM public.organization_assessment_cycles c WHERE c.id=cycle_id AND (SELECT private.is_company_admin(c.organization_id))));

-- Company members cannot use the general question-bank API to browse unassigned domains.
-- Frozen section questions remain readable through their own membership-checked section row.
DROP POLICY IF EXISTS "questions read assigned domains" ON public.question_bank;
CREATE POLICY "questions read assigned domains" ON public.question_bank FOR SELECT TO authenticated
USING ((SELECT private.is_admin()) OR ((SELECT private.account_active()) AND active AND EXISTS (
  SELECT 1 FROM public.assessment_domains d WHERE d.id=content->>'domain' AND d.active AND (
    (NOT EXISTS(SELECT 1 FROM public.organization_memberships m WHERE m.user_id=(SELECT auth.uid()))
      AND (NOT EXISTS(SELECT 1 FROM public.client_assessment_scopes s WHERE s.owner_id=(SELECT auth.uid()))
        OR EXISTS(SELECT 1 FROM public.client_assessment_scopes s WHERE s.owner_id=(SELECT auth.uid()) AND d.id=ANY(s.domain_ids))))
    OR EXISTS(SELECT 1 FROM public.organization_assessment_sections s
      JOIN public.organization_assessment_cycles c ON c.id=s.cycle_id
      JOIN public.organization_memberships m ON m.organization_id=c.organization_id AND m.user_id=(SELECT auth.uid())
      WHERE s.domain_id=d.id AND s.owner_id=(SELECT auth.uid()))
  ))));

-- All organization provisioning remains TSG-admin controlled, even if a company administrator has a valid JWT.
CREATE FUNCTION public.create_client_organization(p_name text,p_industry text DEFAULT '') RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120 OR length(coalesce(p_industry,''))>100 THEN RAISE EXCEPTION 'Invalid organization details';END IF;
  INSERT INTO public.client_organizations(name,industry,created_by) VALUES(btrim(p_name),btrim(p_industry),auth.uid()) RETURNING id INTO result;
  RETURN result;
END;
$$;
CREATE FUNCTION public.add_organization_member(p_organization uuid,p_user uuid,p_role text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF p_role NOT IN ('company_admin','contributor') THEN RAISE EXCEPTION 'Invalid company role';END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=p_user AND role='client') THEN RAISE EXCEPTION 'An active client account is required';END IF;
  IF EXISTS (SELECT 1 FROM public.organization_memberships WHERE user_id=p_user AND organization_id<>p_organization) THEN
    RAISE EXCEPTION 'This account already belongs to another organization'; END IF;
  IF EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=p_organization AND user_id=p_user AND member_role<>p_role) THEN
    RAISE EXCEPTION 'Changing an existing company role requires a separate controlled transfer';END IF;
  IF EXISTS (SELECT 1 FROM public.organization_assessment_sections s JOIN public.organization_assessment_cycles c ON c.id=s.cycle_id
      WHERE c.organization_id=p_organization AND s.owner_id=p_user AND s.status='submitted') THEN
    RAISE EXCEPTION 'Cannot reassign a submitted contributor'; END IF;
  INSERT INTO public.organization_memberships(organization_id,user_id,member_role)
    VALUES(p_organization,p_user,p_role) ON CONFLICT(organization_id,user_id) DO UPDATE SET member_role=EXCLUDED.member_role;
END;
$$;
CREATE FUNCTION public.create_organization_cycle(p_organization uuid,p_title text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_title,''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Enter an assessment cycle title';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=p_organization AND member_role='company_admin') THEN
    RAISE EXCEPTION 'Assign a company administrator before starting a cycle'; END IF;
  INSERT INTO public.organization_assessment_cycles(organization_id,title) VALUES(p_organization,btrim(p_title)) RETURNING id INTO result;
  RETURN result;
END;
$$;
CREATE FUNCTION public.assign_organization_section(p_cycle uuid,p_user uuid,p_domain text,p_question_count integer DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid; org uuid; total integer; target integer; questions jsonb;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  SELECT organization_id INTO org FROM public.organization_assessment_cycles WHERE id=p_cycle AND status='open' FOR UPDATE;
  IF org IS NULL THEN RAISE EXCEPTION 'The cycle is not open';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=org AND user_id=p_user) THEN RAISE EXCEPTION 'Member does not belong to this organization';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id=p_domain AND active) THEN RAISE EXCEPTION 'Assessment area is inactive';END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=p_cycle AND domain_id=p_domain) THEN RAISE EXCEPTION 'This domain is already assigned in this cycle'; END IF;
  SELECT count(*) INTO total FROM public.question_bank WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true';
  IF total=0 OR (p_question_count IS NOT NULL AND (p_question_count<1 OR p_question_count>total)) THEN RAISE EXCEPTION 'Question count must be within the published inventory';END IF;
  target:=coalesce(p_question_count,total);
  WITH ranked AS (
    SELECT content,row_number() OVER (ORDER BY position,id) AS ordinal
    FROM public.question_bank WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true'
  ), picks AS (
    SELECT floor(((s.slot::numeric+0.5)*total)/target)::bigint+1 AS ordinal
    FROM generate_series(0,target-1) s(slot)
  ) SELECT jsonb_agg(r.content ORDER BY r.ordinal) INTO questions FROM picks JOIN ranked r USING(ordinal);
  IF jsonb_array_length(questions)<>target THEN RAISE EXCEPTION 'Could not freeze selected questions';END IF;
  INSERT INTO public.organization_assessment_sections(cycle_id,owner_id,domain_id,question_snapshot)
    VALUES(p_cycle,p_user,p_domain,questions) RETURNING id INTO result;
  RETURN result;
END;
$$;

-- Contributors cannot forge question IDs, mutate published snapshots, or edit submitted sections.
CREATE FUNCTION public.save_organization_section(p_section uuid,p_answers jsonb,p_submit boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE row_data public.organization_assessment_sections%ROWTYPE; cycle_state text; question jsonb; response jsonb; key text; answer_value jsonb;
  rule jsonb; referenced jsonb; visible boolean; op text; expected text;
BEGIN
  IF NOT private.account_active() OR (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Active login required' USING ERRCODE='42501';END IF;
  SELECT * INTO row_data FROM public.organization_assessment_sections WHERE id=p_section FOR UPDATE;
  IF row_data.id IS NULL OR row_data.owner_id<>auth.uid() THEN RAISE EXCEPTION 'This section is not assigned to your account' USING ERRCODE='42501';END IF;
  SELECT status INTO cycle_state FROM public.organization_assessment_cycles WHERE id=row_data.cycle_id;
  IF row_data.status<>'draft' OR cycle_state<>'open' THEN RAISE EXCEPTION 'This section is already locked';END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR octet_length(p_answers::text)>2000000 THEN RAISE EXCEPTION 'Invalid answer payload';END IF;
  FOR key,response IN SELECT a.key,a.value FROM jsonb_each(p_answers) a LOOP
    SELECT q INTO question FROM jsonb_array_elements(row_data.question_snapshot) q WHERE q->>'id'=key;
    IF question IS NULL THEN RAISE EXCEPTION 'Answer for unassigned question %',key;END IF;
    IF jsonb_typeof(response)<>'object' OR NOT(response?'value') THEN RAISE EXCEPTION 'Invalid answer structure';END IF;
    IF response ? 'comment' AND (jsonb_typeof(response->'comment')<>'string' OR length(response->>'comment')>4000) THEN
      RAISE EXCEPTION 'Invalid answer comment';END IF;
    IF response ? 'evidence' AND (jsonb_typeof(response->'evidence')<>'string' OR
      response->>'evidence' NOT IN ('none','described','documented','tested')) THEN
      RAISE EXCEPTION 'Invalid evidence level';END IF;
    IF response ? 'updatedAt' AND (jsonb_typeof(response->'updatedAt')<>'string' OR
      length(response->>'updatedAt')>40) THEN RAISE EXCEPTION 'Invalid answer timestamp';END IF;
    answer_value:=response->'value';
    IF answer_value IS NOT NULL AND jsonb_typeof(answer_value) NOT IN ('string','number','array','null') THEN RAISE EXCEPTION 'Invalid answer value';END IF;
    IF jsonb_typeof(answer_value)='array' AND (question->>'responseType'<>'multi' OR jsonb_array_length(answer_value)>50 OR
      EXISTS (SELECT 1 FROM jsonb_array_elements(answer_value) item WHERE jsonb_typeof(item)<>'string' OR
        length(item #>> '{}')>500)) THEN RAISE EXCEPTION 'Invalid multi-choice answer';END IF;
    IF jsonb_typeof(answer_value)='string' AND question->>'responseType'='single'
      AND answer_value #>> '{}' NOT IN ('unknown','not_applicable') AND
      NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(question->'options','[]'::jsonb)) opt
        WHERE opt=answer_value #>> '{}') THEN RAISE EXCEPTION 'Answer is not a listed option';END IF;
    IF jsonb_typeof(answer_value)='string' AND length(answer_value #>> '{}')>2000 THEN RAISE EXCEPTION 'Answer value too long';END IF;
    IF jsonb_typeof(answer_value)='string' AND (question->>'responseType') IN ('maturity','agreement','likelihood','yes_no_partial') AND answer_value #>> '{}' NOT IN ('unknown','not_applicable') THEN
      IF (question->>'responseType')='maturity' AND answer_value #>> '{}' NOT IN ('Not Established','Informal','Partially Implemented','Established','Optimized') THEN RAISE EXCEPTION 'Invalid maturity answer';END IF;
      IF (question->>'responseType')='agreement' AND answer_value #>> '{}' NOT IN ('Strongly Disagree','Disagree','Neutral','Agree','Strongly Agree') THEN RAISE EXCEPTION 'Invalid agreement answer';END IF;
      IF (question->>'responseType')='likelihood' AND answer_value #>> '{}' NOT IN ('Very Unlikely','Unlikely','Neutral / Unsure','Likely','Very Likely') THEN RAISE EXCEPTION 'Invalid likelihood answer';END IF;
      IF (question->>'responseType')='yes_no_partial' AND answer_value #>> '{}' NOT IN ('No','Partially','Yes') THEN RAISE EXCEPTION 'Invalid answer';END IF;
    END IF;
  END LOOP;
  IF p_submit THEN
    FOR question IN SELECT q FROM jsonb_array_elements(row_data.question_snapshot) q LOOP
      visible:=true;
      IF jsonb_typeof(question->'conditionalRules')='array' THEN
        FOR rule IN SELECT r FROM jsonb_array_elements(question->'conditionalRules') r LOOP
          referenced:=p_answers->(rule->>'questionId')->'value';
          IF referenced IS NULL OR referenced='null'::jsonb OR referenced='"unknown"'::jsonb OR referenced='"not_applicable"'::jsonb THEN
            visible:=false;EXIT;
          END IF;
          op:=rule->>'operator';expected:=rule->>'value';
          IF op='equals' AND referenced<>to_jsonb(expected) THEN visible:=false;EXIT;END IF;
          IF op='notEquals' AND referenced=to_jsonb(expected) THEN visible:=false;EXIT;END IF;
          IF op='includes' AND (jsonb_typeof(referenced)<>'array' OR NOT referenced @> jsonb_build_array(expected)) THEN
            visible:=false;EXIT;END IF;
        END LOOP;
      END IF;
      IF visible AND coalesce((question->>'required')::boolean,false) AND
        (NOT(p_answers ? (question->>'id')) OR coalesce(p_answers->(question->>'id')->>'value','')='') THEN
        RAISE EXCEPTION 'Answer all required questions before submitting the section';
      END IF;
    END LOOP;
  END IF;
  UPDATE public.organization_assessment_sections SET answers=p_answers,
    status=CASE WHEN p_submit THEN 'submitted' ELSE 'draft' END,
    submitted_at=CASE WHEN p_submit THEN now() ELSE NULL END,updated_at=now() WHERE id=p_section;
END;
$$;

-- Read a redacted company profile for contributors; never expose EIN or owner contact details.
CREATE FUNCTION public.get_company_profile_summary() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE p jsonb; org_name text; ind text;
BEGIN
  IF NOT private.account_active() THEN RETURN NULL;END IF;
  SELECT op.data,o.name,o.industry INTO p,org_name,ind
    FROM public.organization_memberships m JOIN public.client_organizations o ON o.id=m.organization_id
    JOIN public.organization_memberships a ON a.organization_id=o.id AND a.member_role='company_admin'
    LEFT JOIN public.organization_profiles op ON op.owner_id=a.user_id
    WHERE m.user_id=auth.uid() AND m.member_role='contributor';
  IF org_name IS NULL THEN RETURN NULL;END IF;
  RETURN (coalesce(p,'{}'::jsonb)-'ein'-'contactEmail'-'contactPhone'-'businessPhone'-'mobilePhone'-'firstName'-'lastName'-'contactPerson')
    || jsonb_build_object('organizationName',org_name,'industry',ind);
END;
$$;
CREATE FUNCTION public.record_organization_authorization(p_notice_version text DEFAULT 'organization-consent-v1') RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE org uuid;
BEGIN
  SELECT organization_id INTO org FROM public.organization_memberships
    WHERE user_id=auth.uid() AND member_role='company_admin';
  IF org IS NULL OR NOT private.is_company_admin(org) THEN RAISE EXCEPTION 'Company administrator required' USING ERRCODE='42501';END IF;
  IF p_notice_version<>'organization-consent-v1' THEN RAISE EXCEPTION 'Unknown authorization notice';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_profiles WHERE owner_id=auth.uid()
      AND data->>'consent'='true') THEN RAISE EXCEPTION 'Save the consented organization profile first';END IF;
  INSERT INTO public.organization_authorizations(organization_id,authorized_by,notice_version)
    VALUES(org,auth.uid(),p_notice_version) ON CONFLICT DO NOTHING;
END;
$$;

-- Limited team directory; administrators can review who owns each section without exposing
-- internal login emails, passwords, or other client profiles to contributors.
CREATE FUNCTION public.company_team_directory(p_organization uuid)
RETURNS TABLE(user_id uuid,display_name text,member_role text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT private.is_admin() AND NOT private.is_company_admin(p_organization) THEN
    RAISE EXCEPTION 'Only authorized administrators may view the team directory' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT m.user_id,p.display_name,m.member_role
    FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization ORDER BY m.member_role,p.display_name;
END;
$$;

-- Submission creates ONE canonical assessment and therefore ONE normal TSG review/report/outbox entry.
-- Department submissions never touch public.assessments or its report-email triggers.
CREATE FUNCTION public.submit_organization_cycle(p_cycle uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.organization_assessment_cycles%ROWTYPE; admin_user uuid; profile jsonb; questions jsonb; answers jsonb;
  domain_ids jsonb; names jsonb; final_id uuid; now_at text; canonical_name text; canonical_industry text;
BEGIN
  SELECT * INTO c FROM public.organization_assessment_cycles WHERE id=p_cycle FOR UPDATE;
  IF c.id IS NULL OR c.status<>'open' OR NOT private.is_company_admin(c.organization_id) THEN
    RAISE EXCEPTION 'Only the company administrator may submit an open company assessment' USING ERRCODE='42501'; END IF;
  SELECT user_id INTO admin_user FROM public.organization_memberships WHERE organization_id=c.organization_id AND member_role='company_admin';
  SELECT data INTO profile FROM public.organization_profiles WHERE owner_id=admin_user;
  SELECT name,industry INTO canonical_name,canonical_industry FROM public.client_organizations WHERE id=c.organization_id;
  IF profile IS NULL OR profile->>'consent'<>'true' OR NOT EXISTS(
      SELECT 1 FROM public.organization_authorizations WHERE organization_id=c.organization_id AND authorized_by=admin_user) THEN
    RAISE EXCEPTION 'The company administrator must complete the profile and record authorization first';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=c.id) OR EXISTS(
      SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=c.id AND status<>'submitted') THEN
    RAISE EXCEPTION 'All assigned teams must submit their sections first'; END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections s
      WHERE s.cycle_id=c.id AND EXISTS(SELECT 1 FROM jsonb_array_elements(s.question_snapshot) q
      WHERE q->>'id' IS NULL)) THEN RAISE EXCEPTION 'Invalid frozen questions';END IF;
  IF (SELECT count(*) FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id)
      <> (SELECT count(DISTINCT q->>'id') FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id) THEN
    RAISE EXCEPTION 'Duplicate question IDs across team sections';END IF;
  SELECT jsonb_agg(q ORDER BY s.domain_id,q->>'id') INTO questions
    FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id;
  SELECT coalesce(jsonb_object_agg(pair.key,pair.value),'{}'::jsonb) INTO answers
    FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_each(s.answers) pair WHERE s.cycle_id=c.id;
  SELECT jsonb_agg(s.domain_id ORDER BY s.domain_id),jsonb_object_agg(s.domain_id,d.label)
    INTO domain_ids,names FROM public.organization_assessment_sections s
    JOIN public.assessment_domains d ON d.id=s.domain_id WHERE s.cycle_id=c.id;
  final_id:=gen_random_uuid();now_at:=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  -- This update is the server-only authorization marker consumed by guard_new_assessment_scope.
  UPDATE public.organization_assessment_cycles SET status='submitted',final_assessment_id=final_id,
    submitted_at=now(),submitted_by=auth.uid() WHERE id=c.id;
  INSERT INTO public.assessments(id,owner_id,stage,data,updated_at) VALUES(final_id,admin_user,'submitted',
    jsonb_build_object('id',final_id,'organizationId',c.organization_id,'organizationCycleId',c.id,
      'company', (profile-'ein') || jsonb_build_object('consent',true,'organizationName',canonical_name,'industry',canonical_industry),
      'type','detailed','answers',answers,'questionSnapshot',questions,'selectedDomains',domain_ids,
      'domainNames',names,'questionBankVersion','org-cycle-v1','createdAt',now_at,'updatedAt',now_at,
      'submittedAt',now_at,'stage','submitted','emailStatus','not_sent'),now());
  RETURN final_id;
END;
$$;

-- Extend the existing new-assessment guard only for a completed, server-authorized cycle.
-- Never trust client-supplied organizationCycleId by itself.
CREATE OR REPLACE FUNCTION private.guard_new_assessment_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE expected text[]; got text[]; actual_questions integer; configured_limits jsonb:='{}'::jsonb;
  expected_ids text[];submitted_ids text[];
BEGIN
  IF TG_OP='UPDATE' THEN
    -- Linking an existing client to a company must never allow an old draft
    -- to produce an independent department report. Historical submitted rows stay intact.
    IF OLD.stage='draft' AND NEW.stage='submitted' AND EXISTS(
        SELECT 1 FROM public.organization_memberships WHERE user_id=NEW.owner_id) THEN
      RAISE EXCEPTION 'Company members submit department sections through the company workspace';END IF;
    IF NEW.data->'questionSnapshot' IS DISTINCT FROM OLD.data->'questionSnapshot'
      OR NEW.data->'selectedDomains' IS DISTINCT FROM OLD.data->'selectedDomains' THEN
      IF NOT private.is_admin() AND current_setting('request.jwt.claim.role',true)<>'service_role' THEN
        RAISE EXCEPTION 'Assessment question scope cannot be modified after creation';END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.data ? 'organizationCycleId' THEN
    IF EXISTS(SELECT 1 FROM public.organization_assessment_cycles c
       JOIN public.organization_memberships m ON m.organization_id=c.organization_id AND m.member_role='company_admin'
       WHERE c.id::text=NEW.data->>'organizationCycleId' AND c.status='submitted'
       AND c.final_assessment_id=NEW.id AND m.user_id=NEW.owner_id
       AND c.organization_id::text=NEW.data->>'organizationId') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Unauthorized organization assessment';
  END IF;
  IF EXISTS(SELECT 1 FROM public.organization_memberships WHERE user_id=NEW.owner_id) THEN
    RAISE EXCEPTION 'Company members must use assigned organization assessment sections';END IF;
  IF private.is_admin() OR current_setting('request.jwt.claim.role',true)='service_role' THEN RETURN NEW;END IF;
  SELECT s.domain_ids,s.question_limits INTO expected,configured_limits FROM public.client_assessment_scopes s WHERE s.owner_id=NEW.owner_id;
  IF expected IS NULL THEN
    SELECT array_agg(id ORDER BY position,id) INTO expected FROM public.assessment_domains WHERE active;
    configured_limits:='{}'::jsonb;
  END IF;
  SELECT array_agg(value ORDER BY value) INTO got FROM jsonb_array_elements_text(coalesce(NEW.data->'selectedDomains','[]'::jsonb)) value;
  IF got IS NULL OR got<>ARRAY(SELECT unnest(expected) ORDER BY 1) THEN RAISE EXCEPTION 'Assessment areas do not match consultant configuration';END IF;
  IF jsonb_typeof(NEW.data->'questionSnapshot')<>'array' THEN RAISE EXCEPTION 'Question snapshot is required';END IF;
  SELECT count(*),array_agg(q->>'id' ORDER BY q->>'id') INTO actual_questions,submitted_ids FROM jsonb_array_elements(NEW.data->'questionSnapshot') q;
  IF actual_questions=0 THEN RAISE EXCEPTION 'At least one question is required';END IF;
  IF NEW.data->>'type'='detailed' THEN
    WITH published AS (
      SELECT b.id,b.content->>'domain' AS area,
        row_number() OVER (PARTITION BY b.content->>'domain' ORDER BY b.position,b.id) AS ordinal,
        count(*) OVER (PARTITION BY b.content->>'domain') AS available
      FROM public.question_bank b WHERE b.active AND b.content->>'domain'=ANY(expected) AND b.content->>'detailedAssessment'='true'
    ),budgets AS (
      SELECT area,available,LEAST(available,coalesce((configured_limits->>area)::integer,available)) AS target
      FROM published GROUP BY area,available
    ),sampled AS (
      SELECT p.id FROM budgets budget CROSS JOIN LATERAL generate_series(0,budget.target-1) pick(slot)
      JOIN published p ON p.area=budget.area AND p.ordinal=floor(((pick.slot::numeric+0.5)*budget.available)/budget.target)::bigint+1
    ) SELECT array_agg(id ORDER BY id) INTO expected_ids FROM sampled;
  ELSE
    SELECT array_agg(b.id ORDER BY b.id) INTO expected_ids FROM public.question_bank b WHERE b.active
      AND b.content->>'domain'=ANY(expected) AND b.content->>'quickAssessment'='true';
  END IF;
  IF submitted_ids IS DISTINCT FROM expected_ids THEN RAISE EXCEPTION 'Assessment snapshot does not match consultant-configured question counts';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q JOIN public.question_bank b ON b.id=q->>'id'
    WHERE q IS DISTINCT FROM b.content) THEN RAISE EXCEPTION 'Assessment question definitions must match the published question bank';END IF;
  RETURN NEW;
END;
$$;

-- Don't allow clients to delete the company-level assessment and cascade away reports.
CREATE FUNCTION private.guard_company_assessment_delete() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.organization_assessment_cycles c WHERE c.final_assessment_id=OLD.id)
   THEN RAISE EXCEPTION 'Company reports are retained; contact TSG for an authorized correction';END IF;
 RETURN OLD;
END;
$$;
CREATE TRIGGER guard_company_assessment_delete BEFORE DELETE ON public.assessments
FOR EACH ROW EXECUTE FUNCTION private.guard_company_assessment_delete();

REVOKE ALL ON FUNCTION public.create_client_organization(text,text),public.add_organization_member(uuid,uuid,text),
 public.create_organization_cycle(uuid,text),public.assign_organization_section(uuid,uuid,text,integer),
 public.save_organization_section(uuid,jsonb,boolean),public.get_company_profile_summary(),
 public.record_organization_authorization(text),public.company_team_directory(uuid),public.submit_organization_cycle(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_client_organization(text,text),public.add_organization_member(uuid,uuid,text),
 public.create_organization_cycle(uuid,text),public.assign_organization_section(uuid,uuid,text,integer),
 public.save_organization_section(uuid,jsonb,boolean),public.get_company_profile_summary(),
 public.record_organization_authorization(text),public.company_team_directory(uuid),public.submit_organization_cycle(uuid) TO authenticated;
