-- Configure explicit question IDs per assessment area without changing published
-- question content, old drafts, submitted answers, or historical report snapshots.
-- Apply AFTER 20261112000000_global_process_intelligence.sql (if used).
ALTER TABLE public.client_assessment_scopes
  ADD COLUMN IF NOT EXISTS question_ids jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.client_assessment_scopes
  DROP CONSTRAINT IF EXISTS client_assessment_scope_question_ids_object;
ALTER TABLE public.client_assessment_scopes
  ADD CONSTRAINT client_assessment_scope_question_ids_object
  CHECK (jsonb_typeof(question_ids)='object');

CREATE OR REPLACE FUNCTION private.validate_assessment_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  configured_domain text;
  requested jsonb;
  available integer;
  selected_count integer;
  valid_count integer;
  unique_count integer;
BEGIN
  IF EXISTS(SELECT 1 FROM unnest(NEW.domain_ids) d WHERE NOT EXISTS(
    SELECT 1 FROM public.assessment_domains a WHERE a.id=d AND a.active)) THEN
    RAISE EXCEPTION 'Scope contains an unknown or inactive assessment domain';
  END IF;
  IF cardinality(ARRAY(SELECT DISTINCT unnest(NEW.domain_ids))) <> cardinality(NEW.domain_ids) THEN
    RAISE EXCEPTION 'Assessment domains must not be duplicated';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=NEW.owner_id AND p.role='client') THEN
    RAISE EXCEPTION 'Assessment scope can only be assigned to a client account';
  END IF;
  -- Domain-archive routines remove assigned domains from existing client scopes.
  -- Automatically retire limits for domains that *were* assigned and are now
  -- removed; do not allow new arbitrary keys for never-assigned domains.
  IF TG_OP='UPDATE' THEN
    FOR configured_domain IN SELECT key FROM jsonb_object_keys(NEW.question_limits) key
      WHERE key=ANY(OLD.domain_ids) AND NOT (key=ANY(NEW.domain_ids)) LOOP
      NEW.question_limits := NEW.question_limits-configured_domain;
    END LOOP;
  END IF;
  FOR configured_domain,requested IN SELECT key,value FROM jsonb_each(NEW.question_limits) LOOP
    IF NOT (configured_domain=ANY(NEW.domain_ids)) THEN
      RAISE EXCEPTION 'Question count specified for an unassigned assessment domain';
    END IF;
    IF jsonb_typeof(requested)<>'number' OR requested::text !~ '^[1-9][0-9]*$'
       OR length(requested::text)>8 THEN
      RAISE EXCEPTION 'Question counts must be positive whole numbers';
    END IF;
    SELECT count(*) INTO available FROM public.question_bank q
      WHERE q.active AND q.content->>'domain'=configured_domain
      AND q.content->>'detailedAssessment'='true';
    IF (requested::text)::integer > available THEN
      RAISE EXCEPTION 'Question count exceeds published questions in %',configured_domain;
    END IF;
  END LOOP;
  -- Retiring an assigned domain also retires its explicit question choices.
  IF TG_OP='UPDATE' THEN
    FOR configured_domain IN SELECT key FROM jsonb_object_keys(NEW.question_ids) key
      WHERE key=ANY(OLD.domain_ids) AND NOT (key=ANY(NEW.domain_ids)) LOOP
      NEW.question_ids := NEW.question_ids-configured_domain;
    END LOOP;
  END IF;
  FOR configured_domain,requested IN SELECT key,value FROM jsonb_each(NEW.question_ids) LOOP
    IF NOT configured_domain=ANY(NEW.domain_ids) THEN
      RAISE EXCEPTION 'Manual questions belong to an unassigned assessment domain';
    END IF;
    IF jsonb_typeof(requested)<>'array' OR jsonb_array_length(requested)=0 OR
       EXISTS(SELECT 1 FROM jsonb_array_elements(requested) entry WHERE jsonb_typeof(entry.value)<>'string') THEN
      RAISE EXCEPTION 'Manual question choices must be a nonempty array of IDs';
    END IF;
    SELECT count(*),count(DISTINCT id) INTO selected_count,unique_count
      FROM jsonb_array_elements_text(requested) id;
    SELECT count(*) INTO valid_count FROM public.question_bank q
      WHERE q.id IN (SELECT jsonb_array_elements_text(requested))
        AND q.active AND q.content->>'domain'=configured_domain
        AND q.content->>'detailedAssessment'='true';
    IF selected_count<>unique_count OR selected_count<>valid_count THEN
      RAISE EXCEPTION 'Manual questions must be unique, active and published in their assigned domain';
    END IF;
    IF NEW.question_limits ? configured_domain AND
       selected_count<>(NEW.question_limits->>configured_domain)::integer THEN
      RAISE EXCEPTION 'Manual questions must match the configured question count';
    END IF;
  END LOOP;
  NEW.updated_at=now();NEW.updated_by=auth.uid();RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.guard_new_assessment_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE expected text[]; got text[]; actual_questions integer; configured_limits jsonb:='{}'::jsonb; configured_ids jsonb:='{}'::jsonb;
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
  SELECT s.domain_ids,s.question_limits,s.question_ids INTO expected,configured_limits,configured_ids FROM public.client_assessment_scopes s WHERE s.owner_id=NEW.owner_id;
  IF expected IS NULL THEN
    SELECT array_agg(id ORDER BY position,id) INTO expected FROM public.assessment_domains WHERE active;
    configured_limits:='{}'::jsonb;
    configured_ids:='{}'::jsonb;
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
      WHERE NOT (configured_ids ? budget.area)
    ), explicit AS (
      SELECT choice.id FROM jsonb_each(configured_ids) domain_ids
      CROSS JOIN LATERAL jsonb_array_elements_text(domain_ids.value) choice(id)
    ), all_expected AS (
      SELECT id FROM sampled UNION ALL SELECT id FROM explicit
    ) SELECT array_agg(id ORDER BY id) INTO expected_ids FROM all_expected;
  ELSE
    SELECT array_agg(b.id ORDER BY b.id) INTO expected_ids FROM public.question_bank b WHERE b.active
      AND b.content->>'domain'=ANY(expected) AND b.content->>'quickAssessment'='true';
  END IF;
  -- A question retired after the administrator configured a manual selection
  -- must not silently remain available for a newly created assessment.
  IF EXISTS(
    SELECT 1 FROM jsonb_each(configured_ids) settings
    CROSS JOIN LATERAL jsonb_array_elements_text(settings.value) choice(id)
    LEFT JOIN public.question_bank b ON b.id=choice.id
      AND b.active AND b.content->>'domain'=settings.key
      AND b.content->>'detailedAssessment'='true'
    WHERE b.id IS NULL
  ) THEN RAISE EXCEPTION 'Manual assessment choices include a retired or unavailable question. Ask TSG to update the configuration';END IF;
  IF submitted_ids IS DISTINCT FROM expected_ids THEN RAISE EXCEPTION 'Assessment snapshot does not match consultant-configured questions';END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(q->'conditionalRules','[]'::jsonb)) rule
    WHERE configured_ids ? (q->>'domain')
      AND NOT ((rule->>'questionId')=ANY(submitted_ids))
  ) THEN RAISE EXCEPTION 'A manually chosen question is missing a conditional prerequisite';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q JOIN public.question_bank b ON b.id=q->>'id'
    WHERE q IS DISTINCT FROM b.content) THEN RAISE EXCEPTION 'Assessment question definitions must match the published question bank';END IF;
  RETURN NEW;
END;
$$;


-- Explicit manual selection for a NEW company-team section. The original
-- automatic-selection function remains unchanged for older clients and callers.
CREATE FUNCTION public.assign_organization_section_selected(
  p_cycle uuid,p_user uuid,p_domain text,p_question_ids text[],p_question_count integer DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid; org uuid; total integer; target integer; questions jsonb;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN
    RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  SELECT organization_id INTO org FROM public.organization_assessment_cycles
    WHERE id=p_cycle AND status='open' FOR UPDATE;
  IF org IS NULL THEN RAISE EXCEPTION 'The cycle is not open';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships
    WHERE organization_id=org AND user_id=p_user) THEN
    RAISE EXCEPTION 'Member does not belong to this organization';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id=p_domain AND active) THEN
    RAISE EXCEPTION 'Assessment area is inactive';END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=p_cycle AND domain_id=p_domain) THEN
    RAISE EXCEPTION 'This domain is already assigned in this cycle';END IF;
  SELECT count(*) INTO total FROM public.question_bank
    WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true';
  target:=cardinality(p_question_ids);
  IF p_question_ids IS NULL OR target IS NULL OR target<1 OR target>total OR
     (p_question_count IS NOT NULL AND target<>p_question_count) OR
     EXISTS(SELECT 1 FROM unnest(p_question_ids) id WHERE id IS NULL OR btrim(id)='') OR
     target<>(SELECT count(DISTINCT id) FROM unnest(p_question_ids) id) THEN
    RAISE EXCEPTION 'Choose the configured number of distinct published questions';
  END IF;
  WITH chosen AS (
    SELECT b.id,b.position,b.content FROM public.question_bank b
    WHERE b.id=ANY(p_question_ids) AND b.active AND b.content->>'domain'=p_domain
      AND b.content->>'detailedAssessment'='true'
  ) SELECT jsonb_agg(content ORDER BY position,id) INTO questions FROM chosen;
  IF questions IS NULL OR jsonb_array_length(questions)<>target THEN
    RAISE EXCEPTION 'Manual selection contains an unknown, inactive or unassigned question';END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(questions) q
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(q->'conditionalRules','[]'::jsonb)) rule
    WHERE NOT (rule->>'questionId'=ANY(p_question_ids))
  ) THEN RAISE EXCEPTION 'A chosen question requires its conditional prerequisite question';END IF;
  INSERT INTO public.organization_assessment_sections(cycle_id,owner_id,domain_id,question_snapshot)
    VALUES(p_cycle,p_user,p_domain,questions) RETURNING id INTO result;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_organization_section_selected(uuid,uuid,text,text[],integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assign_organization_section_selected(uuid,uuid,text,text[],integer) TO authenticated;
