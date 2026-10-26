-- READ ONLY. Run in Supabase SQL Editor after the Sheet1 Legal & Compliance migration.
-- The first query should yield (business-process,60) and (master-data,48).
SELECT content->>'domainElementId' AS element,
  count(*) AS total, count(*) FILTER (WHERE active) AS active,
  count(DISTINCT content->>'sourceRecordId') AS source_ids,
  count(DISTINCT content->>'processCategoryId') AS process_groups,
  count(DISTINCT content->>'dataObjectId') AS data_objects
FROM public.question_bank
WHERE content->>'importBatch'='tsg-legal-compliance-sheet1-20261025'
  AND content->>'domain'='legal'
GROUP BY 1 ORDER BY 1;

-- Should yield zero rows: every older Legal question is retired.
SELECT id,content->>'importBatch' AS batch
FROM public.question_bank
WHERE active AND content->>'domain'='legal'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-legal-compliance-sheet1-20261025';

-- Shows how many original/custom Legal questions were retired (15 on pristine baseline).
SELECT coalesce(content->>'importBatch','original/custom') AS source,
 count(*) FILTER (WHERE active) AS active, count(*) FILTER (WHERE NOT active) AS archived
FROM public.question_bank WHERE content->>'domain'='legal' GROUP BY 1 ORDER BY 1;

-- Should be 24 and 31 respectively.
SELECT (SELECT count(*) FROM public.master_data_objects WHERE id LIKE 'tsg-legal-md-object-%') AS master_objects,
       (SELECT count(*) FROM public.process_catalog WHERE id LIKE 'tsg-legal-bp-area-%' OR id='tsg-legal-md-area') AS catalog_groups;

-- Informational count (may be nonzero). No changes to historical snapshots are intended.
-- To inspect historical Legal snapshots safely:
SELECT count(*) AS assessments_with_historical_legal_questions
FROM public.assessments
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(
   CASE WHEN jsonb_typeof(data->'questionSnapshot')='array' THEN data->'questionSnapshot' ELSE '[]'::jsonb END
 ) q WHERE q->>'domain'='legal' AND q->>'id' LIKE 'LEG-%');
