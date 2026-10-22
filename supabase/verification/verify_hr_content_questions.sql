-- Read-only checks. Run each SELECT separately if SQL Editor displays only the last grid.
-- Run 1 and 2 BEFORE the migration; retain the output. Repeat 2 AFTER the migration.
-- Run 3-6 AFTER the migration. Expected fresh-import values allow for no subsequent admin edits.

-- 1. Preflight: both domains must already exist and be active. Do not rename/create an HR alias.
SELECT id,label,active FROM public.assessment_domains WHERE id IN ('hr','integration') ORDER BY id;
SELECT kind,id,label FROM public.question_classification_options
WHERE kind='domain_element' AND id IN ('business-process','master-data','integration') ORDER BY id;

-- 2. Historical-row fingerprints: each count/digest must be identical before and after import.
-- This deliberately includes all fields/timestamps, saved question snapshots, and retired old questions.
SELECT 'assessments' AS dataset,count(*) AS rows,
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) AS digest FROM public.assessments t
UNION ALL SELECT 'reports',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.reports t
UNION ALL SELECT 'report_deliveries',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.report_deliveries t
UNION ALL SELECT 'assessment_notifications',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.assessment_notifications t
UNION ALL SELECT 'older_question_bank',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.question_bank t
 WHERE content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021'
UNION ALL SELECT 'profiles',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.profiles t
UNION ALL SELECT 'organization_profiles',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.organization_profiles t
UNION ALL SELECT 'client_assessment_scopes',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.client_assessment_scopes t
UNION ALL SELECT 'initial_consultations',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.initial_consultations t
UNION ALL SELECT 'initial_consultation_items',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.initial_consultation_items t
UNION ALL SELECT 'initial_consultation_audit',count(*),
 md5(coalesce(string_agg(md5(to_jsonb(t)::text),'' ORDER BY md5(to_jsonb(t)::text)),'')) FROM public.initial_consultation_audit t
ORDER BY dataset;

-- 3. Expected: 367 total, 367 active, 367 distinct source IDs, 0 POPIT values, 0 target ratings.
SELECT count(*) AS total_imported,count(*) FILTER(WHERE active) AS active_imported,
 count(DISTINCT content->>'sourceRecordId') AS source_ids,
 count(*) FILTER(WHERE content ? 'transformationElementId') AS popit_assigned,
 count(*) FILTER(WHERE content ? 'sourceTargetRating') AS target_ratings_assigned
FROM public.question_bank WHERE content->>'importBatch'='tsg-hr-content-20261021';

-- 4. Expected: hr / business-process / 172 / 35; hr / master-data / 184 / 20;
-- integration / integration / 11 / 1. Original three source gaps have not been filled.
SELECT content->>'domain' AS domain,content->>'domainElementId' AS element,count(*) AS questions,
 count(DISTINCT content->>'processCategoryId') AS categories
FROM public.question_bank WHERE content->>'importBatch'='tsg-hr-content-20261021'
GROUP BY 1,2 ORDER BY 1,2;
SELECT id FROM public.question_bank WHERE content->>'importBatch'='tsg-hr-content-20261021'
 AND id IN ('HRP-16-05','HRP-31-05','HRP-32-05'); -- Expected: no rows.

-- 5. Expected: 92 catalog objects / 20 areas; no broken question-to-object relationships.
SELECT count(*) AS objects,count(DISTINCT category_id) AS areas FROM public.master_data_objects
WHERE domain_id='hr' AND id LIKE 'tsg-hr-md-object-%';
SELECT b.id FROM public.question_bank b LEFT JOIN public.master_data_objects m ON m.id=b.content->>'dataObjectId'
WHERE b.content->>'importBatch'='tsg-hr-content-20261021' AND b.content->>'domainElementId'='master-data'
 AND (m.id IS NULL OR m.domain_id IS DISTINCT FROM b.content->>'domain'
   OR m.category_id IS DISTINCT FROM b.content->>'processCategoryId' OR m.name IS DISTINCT FROM b.content->>'dataObjectName');

-- 6. Source traceability and integration scope. Integration source Sub Process is in description.
SELECT id,active,content->>'domain' AS domain,content->>'domainElementName' AS element,
 content->>'processCategoryName' AS category,coalesce(content->>'dataObjectName',content->>'subprocessName') AS object_or_target,
 content->>'description' AS description,content->>'question' AS question,content->>'sourceRecordId' AS source_id
FROM public.question_bank WHERE id IN ('HRP-01-01','HRP-35-05','HRM-001-A','HRM-092-B','HRI-01','HRI-11') ORDER BY id;
