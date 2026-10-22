-- Run after 20261030000000_archive_legacy_hr_questions.sql.
-- Expected imported rows: HRP=172, HRM=184, HRI=11. Their active counts may
-- be smaller if an administrator had intentionally retired individual new rows.
SELECT content->>'domain' AS domain, content->>'domainElementId' AS element,
  count(*) AS imported, count(*) FILTER (WHERE active) AS active
FROM public.question_bank
WHERE content->>'importBatch'='tsg-hr-content-20261021'
GROUP BY 1,2 ORDER BY 1,2;

-- Expected: no rows. Archived legacy HR questions remain searchable in admin.
SELECT id, content->>'importBatch' AS import_batch
FROM public.question_bank
WHERE active AND content->>'domain'='hr'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021'
ORDER BY id;

-- Shows original/older questions retained in the bank with active=false.
SELECT coalesce(content->>'importBatch','original/custom') AS source,
  count(*) AS archived
FROM public.question_bank
WHERE NOT active AND content->>'domain'='hr'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021'
GROUP BY 1 ORDER BY 1;
