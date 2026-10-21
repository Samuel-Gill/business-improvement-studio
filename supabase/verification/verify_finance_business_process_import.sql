-- READ-ONLY. Run in Supabase SQL Editor after the Finance import migration.
-- 79 total imported; new assessments use these; retired historical questions stay stored.
SELECT count(*) AS imported_finance_questions,
       count(*) FILTER (WHERE active) AS active_imported,
       count(*) FILTER (WHERE content->>'detailedAssessment'='true') AS detailed_enabled,
       count(*) FILTER (WHERE content->>'domainElementId'='business-process') AS business_process_domain_element,
       count(*) FILTER (WHERE content->>'transformationElementId'='unclassified'
                       AND content->>'classificationNeedsReview'='true') AS popit_pending_review,
       count(DISTINCT content->>'processCategoryId') AS distinct_business_processes
FROM public.question_bank
WHERE content->>'importBatch'='tsg-finance-business-process-20261020';

-- All active Finance questions (79 after first run, unless an admin later retires any).
SELECT count(*) AS finance_active_questions FROM public.question_bank
WHERE active AND content->>'domain'='finance';

-- Old Finance questions stay in the bank as retired history.
SELECT count(*) AS older_finance_retired FROM public.question_bank
WHERE NOT active AND content->>'domain'='finance'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-finance-business-process-20261020';

-- Detect accidental activation of older Finance questions.
SELECT id,content->>'question' AS question FROM public.question_bank
WHERE active AND content->>'domain'='finance'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-finance-business-process-20261020'
ORDER BY id LIMIT 20;

-- Imported process categories and the domain-element option.
SELECT count(*) AS finance_business_process_categories
FROM public.process_catalog WHERE id LIKE 'tsg-fin-bp-%';
SELECT kind,id,label FROM public.question_classification_options
WHERE (kind='domain_element' AND id='business-process') OR (kind='change_element' AND id='unclassified');
