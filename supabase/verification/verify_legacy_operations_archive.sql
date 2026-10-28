-- Read-only confirmation. All active counts should be ZERO, and retired
-- legacy questions should remain as records. Run after the migration.
SELECT id,label,active FROM public.assessment_domains WHERE id='operations';
SELECT
  count(*) FILTER (WHERE active) AS active_operations_questions,
  count(*) FILTER (WHERE NOT active) AS retained_retired_operations_questions,
  count(*) FILTER (WHERE id LIKE 'OPE-%') AS legacy_ope_rows
FROM public.question_bank WHERE content->>'domain'='operations';
SELECT count(*) AS client_scopes_still_assigning_operations
FROM public.client_assessment_scopes WHERE 'operations'=ANY(domain_ids);
-- Inspect any drafts or submitted historical records that still reference the
-- archived area: they are intentionally preserved rather than rewritten.
SELECT stage,count(*) AS preserved_assessments_with_operations
FROM public.assessments
WHERE coalesce(data->'selectedDomains','[]'::jsonb) ? 'operations'
GROUP BY stage ORDER BY stage;
