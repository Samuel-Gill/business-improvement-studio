-- Read-only verification after applying 20261022000000. Run as database owner in SQL Editor.
-- Do not paste JWTs, passwords or service-role keys into this script.
SELECT c.relname,c.relrowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN('initial_consultations','initial_consultation_items','initial_consultation_audit');

SELECT tablename,policyname,roles,cmd,qual,with_check FROM pg_policies
WHERE schemaname='public' AND tablename IN('initial_consultations','initial_consultation_items','initial_consultation_audit') ORDER BY tablename;

SELECT p.proname,p.prosecdef,p.proconfig,
  has_function_privilege('anon',p.oid,'EXECUTE') AS anonymous_execute,
  has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN('find_consultation_clients','import_initial_consultation','save_consultation_item','save_consultation_review','admin_maturity_assessments')
ORDER BY p.proname;
-- Expected: anonymous_execute=false; authenticated_execute=true; each RPC explicitly requires active admin.

SELECT grantee,table_name,privilege_type FROM information_schema.role_table_grants
WHERE table_schema='public' AND table_name LIKE 'initial_consultation%' AND grantee IN('anon','authenticated')
ORDER BY table_name,grantee,privilege_type;
-- Expected: authenticated SELECT only. No direct INSERT, UPDATE or DELETE.

SELECT tgname,pg_get_triggerdef(oid) FROM pg_trigger
WHERE tgrelid='public.assessments'::regclass AND tgname='enforce_new_tsg_business_assessment';
SELECT indexname,indexdef FROM pg_indexes
WHERE schemaname='public' AND (tablename LIKE 'initial_consultation%' OR indexname='tsg_maturity_submissions');

-- Compare these observations with your own pre-deployment counts; do not assume fixed production totals.
SELECT active,count(*) AS question_count FROM public.question_bank GROUP BY active ORDER BY active DESC;
SELECT content->>'importBatch' AS import_batch,active,count(*) FROM public.question_bank
WHERE content->>'importBatch'='tsg-hr-business-process-20261020' GROUP BY content->>'importBatch',active;
SELECT stage,data->>'type' AS assessment_type,count(*) FROM public.assessments GROUP BY stage,data->>'type';
SELECT status,count(*) FROM public.initial_consultations GROUP BY status;
