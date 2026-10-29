-- Run as an admin in the Supabase SQL editor after the migration.
-- Read-only checks for domain status and stored question-bank rows.
SELECT d.id,d.label,d.active,
  count(q.id) FILTER (WHERE q.active)::integer AS active_questions,
  count(q.id) FILTER (WHERE NOT q.active)::integer AS retired_questions
FROM public.assessment_domains d
LEFT JOIN public.question_bank q ON q.content->>'domain'=d.id
GROUP BY d.id,d.label,d.active,d.position
ORDER BY d.position,d.id;

-- Operations may have been permanently deleted. If so, expect 0 rows here.
SELECT id,label,active FROM public.assessment_domains WHERE id='operations';
SELECT count(*)::integer AS operations_question_bank_rows
FROM public.question_bank WHERE content->>'domain'='operations';
-- Archived/recently deleted Operations assessment snapshots survive in assessments.
SELECT count(*)::integer AS historical_operations_assessments
FROM public.assessments WHERE coalesce(data->'selectedDomains','[]'::jsonb) ? 'operations';
