-- Run EACH SELECT separately in Supabase SQL Editor: only the final result is displayed
-- when multiple statements are submitted together. All queries are read-only.
-- 1. New imported question counts and classification / POPIT state.
SELECT content->>'domain' AS assessment_domain,
       content->>'domainElementName' AS domain_element,
       COUNT(*) AS imported_questions,
       COUNT(*) FILTER(WHERE active) AS active_questions,
       COUNT(*) FILTER (WHERE NOT (content ? 'transformationElementId')
                     AND NOT (content ? 'transformationElementName')) AS popit_not_assigned,
       COUNT(DISTINCT content->>'processCategoryId') AS categories,
       COUNT(DISTINCT content->>'dataObjectId') AS data_objects,
       COUNT(DISTINCT content->>'subprocessId') AS activities_or_targets
FROM public.question_bank
WHERE content->>'importBatch'='tsg-collective-20261021'
GROUP BY content->>'domain',content->>'domainElementName'
ORDER BY assessment_domain,domain_element;

-- 2. All existing Finance imports must remain present (and their admin-chosen status unchanged).
SELECT content->>'importBatch' AS import_batch,
       COUNT(*) AS total_questions,
       COUNT(*) FILTER(WHERE active) AS active_questions
FROM public.question_bank
WHERE content->>'importBatch' IN ('tsg-finance-business-process-20261020','tsg-finance-master-data-20261020',
                                  'tsg-hr-business-process-20261020')
GROUP BY content->>'importBatch' ORDER BY import_batch;

-- 3. Check domain registration, including assignability from the administrator workspace.
SELECT id,label,active,position FROM public.assessment_domains
WHERE id IN ('sales-distribution','materials-management','integration') ORDER BY id;

-- 4. Integration Domain Element, distinct from the Integration Assessment Domain.
SELECT kind,id,label FROM public.question_classification_options
WHERE kind='domain_element' AND id='integration';

-- 5. Prove source prefixes and question counts; original source IDs remain embedded.
SELECT CASE WHEN id LIKE 'SD-MD-%' THEN 'SD Master Data'
            WHEN id LIKE 'SD-INT-%' THEN 'SD Integration'
            WHEN id LIKE 'SD-%' THEN 'SD Business Process'
            WHEN id LIKE 'MM-P-%' THEN 'MM Business Process (3 per source process)'
            WHEN id LIKE 'MM-M-%' THEN 'MM Master Data (3 per data object)'
            WHEN id LIKE 'MM-I-%' THEN 'MM Integration'
            WHEN id LIKE 'I-%' THEN 'FI Integration' END AS question_group,
       COUNT(*) AS questions,
       COUNT(DISTINCT content->>'sourceRecordId') AS source_records
FROM public.question_bank
WHERE content->>'importBatch'='tsg-collective-20261021'
GROUP BY 1 ORDER BY 1;

-- 6. Sample original wording, classification mapping and process references.
SELECT id,content->>'domain' AS domain,content->>'domainElementName' AS domain_element,
       content->>'processCategoryName' AS category,
       COALESCE(content->>'dataObjectName',content->>'subprocessName','') AS specific_object,
       content->>'sourceRecordId' AS source_id,content->>'question' AS question,
       COALESCE(content->>'transformationElementName','') AS popit
FROM public.question_bank
WHERE id IN ('SD-001','SD-MD-001','SD-INT-001','MM-P-001-Q1','MM-M-001-Q3','MM-I-001','I-001')
ORDER BY id;

-- 7. Safety count: at most one active source question ID, no retired rows in this import by default.
SELECT COUNT(*) AS total_new, COUNT(*) FILTER(WHERE active) AS active_new,
       COUNT(DISTINCT id) AS distinct_ids
FROM public.question_bank WHERE content->>'importBatch'='tsg-collective-20261021';
