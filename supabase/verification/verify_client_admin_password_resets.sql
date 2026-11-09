-- Run in Supabase SQL Editor after deploying 20261115000000_client_admin_password_resets.sql.
-- Read-only inspection; never output passwords or password hashes.
SELECT to_regclass('public.client_password_reset_events') AS audit_table;
SELECT proname,pg_get_function_result(oid) AS returns
FROM pg_proc WHERE oid='private.account_active(uuid)'::regprocedure;
SELECT status,count(*) AS reset_events FROM public.client_password_reset_events GROUP BY status ORDER BY status;
-- Pending flag counts only; do not expose user identifiers in routine operational logs.
SELECT count(*) AS accounts_waiting_for_password_replacement
FROM auth.users WHERE raw_app_meta_data->>'tsg_password_reset_required'='true';
