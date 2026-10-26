-- Run as read-only checks AFTER deploying 20261105000000_replace_sd_sheet1_questions.sql.
-- Expected Business Process 80, Master Data 40, Integration 10 (all active initially).
SELECT content->>'domain' AS domain,
       content->>'domainElementId' AS domain_element,
       count(*) AS total,
       count(*) FILTER (WHERE active) AS active,
       count(*) FILTER (WHERE NOT active) AS archived
FROM public.question_bank
WHERE content->>'importBatch'='tsg-sd-sheet1-refresh-20261025'
GROUP BY 1,2 ORDER BY 1,2;

-- Should return 0. Every old SD question must have been removed, including
-- old archived rows; other integration content is not targeted.
SELECT count(*) AS legacy_sd_questions_remaining
FROM public.question_bank
WHERE (content->>'domain'='sales-distribution'
       AND content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025')
   OR (content->>'domain'='integration'
       AND content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025'
       AND (id LIKE 'SD-INT-%' OR content->>'sourceRecordId' LIKE 'SD-INT-%'));

-- Should return total=130, source_ids=130, business_process=80, master_data=40, integration=10.
SELECT count(*) AS total,
       count(DISTINCT content->>'sourceRecordId') AS source_ids,
       count(*) FILTER(WHERE content->>'domainElementId'='business-process') AS business_process,
       count(*) FILTER(WHERE content->>'domainElementId'='master-data') AS master_data,
       count(*) FILTER(WHERE content->>'domainElementId'='integration') AS integration
FROM public.question_bank
WHERE content->>'importBatch'='tsg-sd-sheet1-refresh-20261025';

-- Historical draft/submitted assessments are NOT deleted or rewritten.
-- The result may include historical SD-001 snapshots: this is expected.
SELECT stage, count(*) AS assessments
FROM public.assessments
GROUP BY 1 ORDER BY 1;
