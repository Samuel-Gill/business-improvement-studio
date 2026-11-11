-- Retire the original Operations & Process area (OPE-01 ... OPE-15).
-- This is a one-time administrator-approved catalog cleanup, not the general
-- archive_custom_assessment_domain RPC (which protects built-in domains).
-- Keep the domain row, question contents, all assessment snapshots, drafts,
-- answers, reviewed findings and report artifacts for historical reference.
-- Run AFTER 20261108000000_client_assessment_question_limits.sql when installed.
BEGIN;

DO $archive_legacy_operations$
DECLARE
  unexpected_ids text;
BEGIN
  -- Fail closed on unexpected content rather than retire a subsequently
  -- customized Operations inventory that was not part of the original request.
  SELECT string_agg(q.id, ', ' ORDER BY q.id) INTO unexpected_ids
  FROM public.question_bank q
  WHERE q.active AND q.content->>'domain'='operations'
    AND q.id <> ALL(ARRAY[
      'OPE-01','OPE-02','OPE-03','OPE-04','OPE-05',
      'OPE-06','OPE-07','OPE-08','OPE-09','OPE-10',
      'OPE-11','OPE-12','OPE-13','OPE-14','OPE-15'
    ]);
  IF unexpected_ids IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected active Operations questions: %. Review before archiving.',unexpected_ids
      USING ERRCODE='23514';
  END IF;

  -- Do not silently broaden a client's assessment scope to another domain,
  -- delete their assignment, or leave an invalid empty assignment.
  IF EXISTS (
    SELECT 1 FROM public.client_assessment_scopes s
    WHERE 'operations'=ANY(s.domain_ids)
      AND cardinality(s.domain_ids)=1
  ) THEN
    RAISE EXCEPTION 'Operations is the only assigned area for one or more clients. Assign those clients another area in Admin > Clients before migrating.'
      USING ERRCODE='23514';
  END IF;

  -- Keep conditional logic sound: a live question in another domain must not
  -- depend on a question being retired here.
  IF EXISTS (
    SELECT 1 FROM public.question_bank dependent
    WHERE dependent.active
      AND dependent.content->>'domain' IS DISTINCT FROM 'operations'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
            THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END
        ) rule(item)
        JOIN public.question_bank source ON source.id=rule.item->>'questionId'
        WHERE source.active AND source.content->>'domain'='operations'
      )
  ) THEN
    RAISE EXCEPTION 'Another published question depends on Operations. Resolve its conditional rule before archiving.'
      USING ERRCODE='23514';
  END IF;

  -- Defensive check: published questions must still be available for both flows.
  IF NOT EXISTS (
    SELECT 1 FROM public.question_bank q WHERE q.active
      AND q.content->>'domain' IS DISTINCT FROM 'operations'
      AND q.content->>'quickAssessment'='true'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.question_bank q WHERE q.active
      AND q.content->>'domain' IS DISTINCT FROM 'operations'
      AND q.content->>'detailedAssessment'='true'
  ) THEN
    RAISE EXCEPTION 'Archiving Operations would leave no published quick or detailed assessment questions.'
      USING ERRCODE='23514';
  END IF;

  -- Update assignments BEFORE disabling the domain. The existing validation
  -- trigger rejects inactive domain IDs. With the question-limits migration,
  -- the same trigger also removes the retired domain's question count setting.
  UPDATE public.client_assessment_scopes
    SET domain_ids=array_remove(domain_ids,'operations')
    WHERE 'operations'=ANY(domain_ids);

  -- Retire questions BEFORE deactivating the domain; the question-bank
  -- classification trigger requires an active domain during question updates.
  UPDATE public.question_bank
    SET active=false
    WHERE active AND content->>'domain'='operations';

  UPDATE public.assessment_domains
    SET active=false
    WHERE id='operations' AND active;
END;
$archive_legacy_operations$;

COMMIT;
