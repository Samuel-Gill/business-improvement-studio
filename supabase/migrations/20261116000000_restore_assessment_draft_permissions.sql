-- Forward-only repair for the clean 2026-11-09 Supabase baseline.
-- The historical initial migration granted column-scoped INSERT and UPDATE to
-- authenticated users, but these were omitted from the consolidated schema.
-- IMPORTANT: Do not grant table-wide UPDATE on public.assessments: that would
-- expose review_status, delivery_status and other server-controlled columns.

BEGIN;

GRANT INSERT (id, owner_id, stage, data, updated_at)
ON TABLE public.assessments TO authenticated;

GRANT UPDATE (data, stage, updated_at)
ON TABLE public.assessments TO authenticated;

COMMIT;
