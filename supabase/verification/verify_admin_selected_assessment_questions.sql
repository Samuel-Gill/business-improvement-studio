-- Read-only verification after 20261113000000_admin_selected_assessment_questions.sql.
-- Execute as an authorized database administrator in Supabase SQL Editor.
SELECT column_name,data_type,column_default
FROM information_schema.columns
WHERE table_schema='public' AND table_name='client_assessment_scopes'
  AND column_name IN ('question_limits','question_ids')
ORDER BY column_name;

SELECT n.nspname AS function_schema,p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS signature
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE (n.nspname='public' AND p.proname='assign_organization_section_selected')
   OR (n.nspname='private' AND p.proname IN ('guard_new_assessment_scope','validate_assessment_scope'))
ORDER BY n.nspname,p.proname;

SELECT count(*) AS configured_client_scopes,
       count(*) FILTER (WHERE question_ids<>'{}'::jsonb) AS manually_configured_scopes
FROM public.client_assessment_scopes;
-- No question-bank, assessment, or report rows are changed by the migration.
