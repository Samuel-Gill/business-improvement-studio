-- Run with Supabase SQL Editor after deploying 20261108000000.
-- No assessment/customer data is returned by these checks.
SELECT column_name,data_type,column_default,is_nullable
FROM information_schema.columns
WHERE table_schema='public' AND table_name='client_assessment_scopes' AND column_name='question_limits';
SELECT count(*) AS invalid_saved_limits
FROM public.client_assessment_scopes s
WHERE jsonb_typeof(s.question_limits)<>'object'
  OR EXISTS(SELECT 1 FROM jsonb_each(s.question_limits) lim
    WHERE NOT (lim.key=ANY(s.domain_ids))
       OR jsonb_typeof(lim.value)<>'number'
       OR lim.value::text !~ '^[1-9][0-9]*$');
SELECT tgname, tgenabled FROM pg_trigger
WHERE tgrelid IN ('public.client_assessment_scopes'::regclass,'public.assessments'::regclass)
AND tgname IN ('validate_tsg_scope','guard_new_tsg_assessment_scope');
