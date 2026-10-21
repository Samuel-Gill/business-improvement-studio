-- Run separately in Supabase SQL Editor after the import. READ ONLY.
SELECT
 COUNT(*) AS master_data_questions,
 COUNT(*) FILTER (WHERE active) AS active_master_data_questions,
 COUNT(*) FILTER (WHERE content->>'domain'='finance' AND content->>'domainElementId'='master-data') AS correct_domain_element,
 COUNT(*) FILTER (WHERE content->>'transformationElementId'='information') AS popit_information,
 COUNT(*) FILTER (WHERE content->>'dataObjectId' IS NOT NULL AND content->>'dataObjectName' IS NOT NULL) AS mapped_data_objects,
 COUNT(DISTINCT content->>'processCategoryId') AS distinct_master_data_areas,
 COUNT(DISTINCT content->>'dataObjectId') AS distinct_data_objects
FROM public.question_bank
WHERE content->>'importBatch'='tsg-finance-master-data-20261020';

-- Expect 79 existing Finance Business Process questions still active; no reimport/retirement.
SELECT
 COUNT(*) FILTER (WHERE active) AS active_finance_business_process,
 COUNT(*) AS original_finance_business_process_records
FROM public.question_bank
WHERE content->>'importBatch'='tsg-finance-business-process-20261020';

-- Catalog and RLS checks.
SELECT count(*) AS master_data_catalog_objects FROM public.master_data_objects WHERE domain_id='finance';
SELECT count(*) AS imported_master_data_areas FROM public.process_catalog WHERE id LIKE 'tsg-fin-md-area-%';
SELECT relname,relrowsecurity FROM pg_class WHERE oid='public.master_data_objects'::regclass;

-- Review imported sample, run as a SEPARATE query if the editor only shows the final result.
SELECT q.id,q.content->>'subcategory' AS master_data_area,q.content->>'dataObjectName' AS data_object,
 q.content->>'question' AS question,q.content->>'transformationElementName' AS popit
FROM public.question_bank q
WHERE q.content->>'importBatch'='tsg-finance-master-data-20261020'
ORDER BY q.id LIMIT 15;
