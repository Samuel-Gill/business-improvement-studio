# Admin question counts per assessment area + Integration explanation

## What changes

Under **Admin Workspace → Clients → Assessment configuration**, enable the desired assessment areas. Each enabled card now has **Questions for this assessment area**. Leave the field empty (**All**) to include the full published inventory, or enter a whole number between **1** and the area's current active Business Assessment question count. The preview shows the configured total. Each client's configuration is independent.

The Integration area also has the same collapsible **About Integration** panel used by the other eight supplied area definitions. It describes cross-system information flows, interface ownership, accuracy, reconciliation, monitoring, exception handling and security, without relying on a specific software vendor.

The limits apply **only when the client starts a new assessment**. Existing drafts, submitted assessments, review results, frozen question snapshots and PDFs are unchanged. The selected questions are evenly spaced across the published question order to cover the inventory more broadly than taking its first N entries. This is a sampling approach; very small counts are not suitable for a comprehensive maturity assessment, and some process groups may have no selected question. Different question sets affect direct benchmark comparability.

## Deployment — SQL first

1. Back up your Supabase database and review the migration.
2. Apply `supabase/migrations/20261108000000_client_assessment_question_limits.sql` to **the same Supabase project used by the deployed frontend** (using your normal migration workflow). Do not edit older migrations.
3. Run `supabase/verification/verify_client_assessment_question_limits.sql` to check the new column and triggers. The invalid-saved-limits count should be zero.
4. Deploy the frontend to Vercel.
5. In Admin → Clients, configure and save e.g. HR = 12 and Integration = 8. Create a **new** test client assessment. The client should see exactly those numbers if the current published bank has enough questions.
6. Edit the admin limits afterwards and confirm that the previously created draft retains its existing frozen question set. New assessments should pick up the latest limits.

**Do not deploy the frontend before the migration.** The frontend now reads and writes `client_assessment_scopes.question_limits`, which does not exist on older databases. This patch needs Supabase SQL but does not require Edge Function redeployment, a new database table, data seeding, or new RLS grants.

## Security and compatibility

The existing admin-only RLS policy still governs assessment configurations; clients can only read their own scope. The database validates configured domain IDs and positive integer counts, and the assessment INSERT guard independently computes the expected question IDs and verifies each frozen question definition matches the published bank. Clients cannot alter an established snapshot. If the bank shrinks after configuration, new assessments use the available count. Removed domains automatically lose old count settings during archive operations.

Question selection is deterministic and follows published `question_bank.position,id` order; do not change that ordering in the cloud question-loading service without updating the SQL guard. Legacy Quick snapshots keep their previous handling. The new Integration description is frontend-only; the existing stored Integration domain text is preserved as a fallback.

## Validation

Run `npm run typecheck`, `npm test`, and `npm run build` in your standard build environment. Regression tests: `src/tests/assessmentQuestionLimits.test.ts`. SQL includes no `DELETE`, `TRUNCATE` or backfill of assessment records.
