-- Read-only verification for 20261104000000_import_ocm_assessment.sql
-- Query 1: expect exactly one active OCM category.
SELECT id,label,active,position FROM public.assessment_domains WHERE id='ocm';

-- Query 2: expect 126 business-process and 75 master-data questions, all active on first import.
-- Later admin-retired questions appropriately reduce active counts without deleting them.
SELECT content->>'domainElementId' AS element,
 count(*) AS imported,
 count(*) FILTER(WHERE active) AS active,
 count(DISTINCT content->>'processCategoryId') AS process_groups,
 count(DISTINCT content->>'subprocessId') AS subprocesses,
 count(DISTINCT content->>'dataObjectId') AS data_objects,
 count(*) FILTER(WHERE content->>'quickAssessment'='true') AS quick_questions
FROM public.question_bank
WHERE content->>'domain'='ocm'
 AND content->>'importBatch'='tsg-sap-ocm-workbook-20261025'
GROUP BY 1 ORDER BY 1;

-- Query 3: expect 0 rows. No stray active OCM questions from unrelated batches.
SELECT id,content->>'importBatch' AS import_batch
FROM public.question_bank
WHERE active AND content->>'domain'='ocm'
 AND content->>'importBatch' IS DISTINCT FROM 'tsg-sap-ocm-workbook-20261025';

-- Query 4: expect 18, 126, 25 and one Master Data group.
SELECT
 (SELECT count(*) FROM public.process_catalog WHERE id LIKE 'tsg-ocm-bp-area-%') AS process_areas,
 (SELECT count(*) FROM public.process_catalog WHERE id LIKE 'tsg-ocm-bp-item-%') AS process_objects,
 (SELECT count(*) FROM public.master_data_objects WHERE domain_id='ocm' AND id LIKE 'tsg-ocm-md-object-%') AS data_objects,
 (SELECT count(*) FROM public.process_catalog WHERE id='tsg-ocm-md-area') AS data_group;

-- Query 5: show existing assignments. This import does not auto-assign OCM to any client.
SELECT count(*) AS existing_client_scopes_with_ocm
FROM public.client_assessment_scopes WHERE 'ocm'=ANY(domain_ids);
