-- Read-only verification. Run EACH SELECT separately in Supabase SQL Editor if only
-- the last result grid is displayed.

-- 1. Exactly 162, all active, no duplicate IDs inside the Customer Service import.
SELECT count(*) AS total_imported,
 count(*) FILTER(WHERE active) AS active_imported,
 count(DISTINCT id) AS unique_question_ids,
 count(*) FILTER(WHERE content ? 'transformationElementId') AS popit_assigned
FROM public.question_bank
WHERE content->>'importBatch'='tsg-customer-service-20261021';

-- 2. 72 Business Process + 80 Master Data + 10 Integration.
SELECT content->>'domain' AS assessment_domain,
 content->>'domainElementName' AS domain_element, count(*) AS active_questions
FROM public.question_bank
WHERE active AND content->>'importBatch'='tsg-customer-service-20261021'
GROUP BY 1,2 ORDER BY 1,2;

-- 3. Existing collective 329 questions remain intact.
SELECT content->>'importBatch' AS import_batch,
 count(*) AS total_questions,
 count(*) FILTER(WHERE active) AS active_questions
FROM public.question_bank
WHERE content->>'importBatch' IN ('tsg-collective-20261021','tsg-customer-service-20261021',
 'tsg-finance-business-process-20261020','tsg-finance-master-data-20261020')
GROUP BY 1 ORDER BY 1;

-- 4. Inspect representative Customer Service questions and original source IDs.
SELECT id,content->>'domain' AS domain,
 content->>'domainElementName' AS domain_element,
 content->>'processCategoryName' AS category,
 COALESCE(content->>'dataObjectName',content->>'subprocessName') AS object,
 content->>'question' AS question
FROM public.question_bank
WHERE content->>'importBatch'='tsg-customer-service-20261021'
ORDER BY id LIMIT 20;
