-- Read-only verification after 20261106000000_refresh_technical_process_assessment.sql
-- Expected imported questions: 151 active on initial rollout, 22 processes.
-- Previously retired imported questions should remain retired when replayed.
SELECT id,label,active FROM public.assessment_domains WHERE id='technology';

SELECT
  COUNT(*) AS total_imported,
  COUNT(*) FILTER (WHERE active) AS active_imported,
  COUNT(DISTINCT content->>'processCategoryId') AS business_process_count,
  COUNT(DISTINCT content->>'subprocessId') AS process_controls,
  COUNT(*) FILTER (WHERE content->>'domainElementId'='business-process') AS business_process_questions
FROM public.question_bank
WHERE content->>'importBatch'='tsg-technical-process-20261025'
  AND content->>'domain'='technology';

SELECT content->>'processCategoryName' AS business_process,
  COUNT(*) AS question_count
FROM public.question_bank
WHERE active AND content->>'importBatch'='tsg-technical-process-20261025'
GROUP BY 1 ORDER BY 1;

SELECT
  COUNT(*) FILTER (WHERE active AND content->>'importBatch' IS DISTINCT FROM 'tsg-technical-process-20261025') AS old_still_active,
  COUNT(*) FILTER (WHERE NOT active AND content->>'importBatch' IS DISTINCT FROM 'tsg-technical-process-20261025') AS old_archived
FROM public.question_bank
WHERE content->>'domain'='technology';

SELECT COUNT(*) AS orphan_imported_categories
FROM public.question_bank q
LEFT JOIN public.process_catalog p ON p.id=q.content->>'processCategoryId'
WHERE q.content->>'importBatch'='tsg-technical-process-20261025'
  AND (p.id IS NULL OR p.type_id<>'support' OR p.parent_id IS NOT NULL);

-- Unrelated domain question totals: compare with a saved pre-deployment result.
SELECT content->>'domain' AS domain,COUNT(*) AS total,COUNT(*) FILTER(WHERE active) AS active
FROM public.question_bank WHERE content->>'domain'<>'technology'
GROUP BY 1 ORDER BY 1;
