-- Run in Supabase SQL Editor AFTER 20261021000000_import_hr_business_process_workbook.sql.
-- Read-only verification. All queries should return the expected values described below.

-- 1. Exactly 90 imported rows. For a fresh import, all 90 should be active;
--    if an administrator later retires one, active_count can be less than 90.
SELECT count(*) AS imported_total,
       count(*) FILTER (WHERE active) AS imported_active,
       count(*) FILTER (WHERE active AND content->>'quickAssessment'='true') AS quick_active,
       count(*) FILTER (WHERE active AND content->>'detailedAssessment'='true') AS detailed_active,
       count(DISTINCT content->>'subcategory') AS hr_functions,
       count(DISTINCT content->>'transformationElementId') AS popit_dimensions
FROM public.question_bank
WHERE content->>'importBatch'='tsg-hr-business-process-20261020';
-- Expected on initial install: 90 | 90 | 18 | 90 | 18 | 5

-- 2. Every HR Function must have five questions, one per POPIT category,
--    with Domain Element "Business Process" and a nonempty mapped Process Category.
SELECT content->>'subcategory' AS hr_function,
       count(*) AS questions,
       count(DISTINCT content->>'transformationElementId') AS popit_count,
       count(*) FILTER (WHERE content->>'domainElementId'='business-process') AS business_process_count,
       count(*) FILTER (WHERE content->>'processCategoryId' IS NOT NULL) AS mapped_process_count
FROM public.question_bank
WHERE content->>'importBatch'='tsg-hr-business-process-20261020'
GROUP BY 1 ORDER BY 1;
-- Expected for each of the 18 functions: 5 | 5 | 5 | 5

-- 3. All original published HR questions should now be retired, not deleted.
SELECT id,active,content->>'subcategory' AS previous_category
FROM public.question_bank
WHERE id IN ('HR-01','HR-02','HR-03','HR-04','HR-05','HR-06','HR-07','HR-08',
             'HR-09','HR-10','HR-11','HR-12','HR-13','HR-14','HR-15')
ORDER BY id;
-- Expected for existing rows: active=false; IDs and content unchanged.

-- 4. Inspect imported examples and their source target rating (NOT a client result).
SELECT id, content->>'question' AS question,
       content->>'subcategory' AS hr_function,
       content->>'domainElementName' AS domain_element,
       content->>'transformationElementName' AS popit,
       content->>'processTypeId' AS process_type,
       content->>'sourceTargetRating' AS reference_target,
       active
FROM public.question_bank
WHERE id IN ('HR-01-01','HR-05-04','HR-12-03','HR-18-05')
ORDER BY id;
