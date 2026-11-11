-- Per-client, per-domain question budgets for NEW Business Assessments only.
-- No historic records/snapshots, question-bank rows, or scoring rules are changed.
ALTER TABLE public.client_assessment_scopes
  ADD COLUMN IF NOT EXISTS question_limits jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.client_assessment_scopes
  DROP CONSTRAINT IF EXISTS client_assessment_scope_question_limits_object;
ALTER TABLE public.client_assessment_scopes
  ADD CONSTRAINT client_assessment_scope_question_limits_object
  CHECK (jsonb_typeof(question_limits) = 'object');

-- Validate admin configuration at the database boundary, not only in the UI.
CREATE OR REPLACE FUNCTION private.validate_assessment_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  configured_domain text;
  requested jsonb;
  available integer;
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
  NEW.updated_at=now();NEW.updated_by=auth.uid();RETURN NEW;
END;
$$;

-- Server-side snapshot validation mirrors the evenly spaced published-order
-- selection algorithm in src/services/assessmentQuestionLimits.ts. Otherwise a
-- client could choose their own subset or spoof a higher-maturity benchmark.
-- Preserve preexisting UPDATE behavior: drafts are frozen after first creation.
CREATE OR REPLACE FUNCTION private.guard_new_assessment_scope() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  expected text[];
  got text[];
  actual_questions integer;
  configured_limits jsonb := '{}'::jsonb;
  expected_ids text[];
  submitted_ids text[];
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.data->'questionSnapshot' IS DISTINCT FROM OLD.data->'questionSnapshot'
      OR NEW.data->'selectedDomains' IS DISTINCT FROM OLD.data->'selectedDomains' THEN
      IF NOT private.is_admin() AND current_setting('request.jwt.claim.role',true)<>'service_role' THEN
        RAISE EXCEPTION 'Assessment question scope cannot be modified after creation';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF private.is_admin() OR current_setting('request.jwt.claim.role',true)='service_role' THEN RETURN NEW;END IF;
  SELECT s.domain_ids,s.question_limits INTO expected,configured_limits
    FROM public.client_assessment_scopes s WHERE s.owner_id=NEW.owner_id;
  IF expected IS NULL THEN
    SELECT array_agg(id ORDER BY position,id) INTO expected
      FROM public.assessment_domains WHERE active;
    configured_limits := '{}'::jsonb;
  END IF;
  SELECT array_agg(value ORDER BY value) INTO got
    FROM jsonb_array_elements_text(coalesce(NEW.data->'selectedDomains','[]'::jsonb)) value;
  IF got IS NULL OR got<>ARRAY(SELECT unnest(expected) ORDER BY 1) THEN
    RAISE EXCEPTION 'Assessment areas do not match consultant configuration';
  END IF;
  IF jsonb_typeof(NEW.data->'questionSnapshot')<>'array' THEN
    RAISE EXCEPTION 'Question snapshot is required';
  END IF;
  SELECT count(*),array_agg(q->>'id' ORDER BY q->>'id')
    INTO actual_questions,submitted_ids
    FROM jsonb_array_elements(NEW.data->'questionSnapshot') q;
  IF actual_questions=0 THEN RAISE EXCEPTION 'At least one question is required';END IF;

  -- For the normal Business Assessment only: deterministic question counts
  -- from published bank positions. Legacy Quick assessments keep the original
  -- requirement for all quick questions (no new quick-client entry point).
  IF NEW.data->>'type'='detailed' THEN
    WITH published AS (
      SELECT b.id,b.content->>'domain' AS area,
        row_number() OVER (PARTITION BY b.content->>'domain' ORDER BY b.position,b.id) AS ordinal,
        count(*) OVER (PARTITION BY b.content->>'domain') AS available
      FROM public.question_bank b
      WHERE b.active AND b.content->>'domain'=ANY(expected)
        AND b.content->>'detailedAssessment'='true'
    ), budgets AS (
      SELECT area,available,
        LEAST(available,coalesce((configured_limits->>area)::integer,available)) AS target
      FROM published GROUP BY area,available
    ), sampled AS (
      SELECT p.id FROM budgets budget
        CROSS JOIN LATERAL generate_series(0,budget.target-1) pick(slot)
        JOIN published p ON p.area=budget.area
          AND p.ordinal=floor(((pick.slot::numeric+0.5)*budget.available)/budget.target)::bigint+1
    )
    SELECT array_agg(id ORDER BY id) INTO expected_ids FROM sampled;
  ELSE
    SELECT array_agg(b.id ORDER BY b.id) INTO expected_ids
    FROM public.question_bank b WHERE b.active
      AND b.content->>'domain'=ANY(expected)
      AND b.content->>'quickAssessment'='true';
  END IF;
  IF submitted_ids IS DISTINCT FROM expected_ids THEN
    RAISE EXCEPTION 'Assessment snapshot does not match consultant-configured question counts';
  END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q
    JOIN public.question_bank b ON b.id=q->>'id'
    WHERE q IS DISTINCT FROM b.content
  ) THEN
    RAISE EXCEPTION 'Assessment question definitions must match the published question bank';
  END IF;
  RETURN NEW;
END;
$$;
-- Existing validate_tsg_scope and guard_new_tsg_assessment_scope triggers invoke
-- the replaced functions automatically; no trigger changes or elevated grants.
