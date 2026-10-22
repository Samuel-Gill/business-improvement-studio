# Archive old HR questions while keeping the new HR Content questions

The uploaded **HR Content.pdf** contains the same source IDs as the repository's
`20261028000000_hr_content_questions.sql` migration: **172 HR Business Process**
(`HRP-*`), **184 HR Master Data** (`HRM-*`), and **11 Integration** (`HRI-*`).
The PDF's 367 IDs were compared with the migration's import list and matched.

## Apply

1. Back up the database (and ideally deploy to staging first).
2. Apply the included migration
   `supabase/migrations/20261030000000_archive_legacy_hr_questions.sql`
   **after** `20261028000000_hr_content_questions.sql`. If you installed the
   earlier archived-category-deletion patch, its `20261029000000` migration
   should run first as usual.
3. Run `supabase/verification/verify_hr_legacy_archive.sql` in the SQL Editor.
4. Refresh administrator/client browser tabs so the newly retired bank rows no
   longer appear in **new** questionnaires.

## What changes

- Old active HR questions are **archived** (`question_bank.active = false`). This
  includes the earlier 90-question HR workbook batch and any other legacy/custom
  HR questions not tagged with the new PDF import batch. The 15 original HR seed
  questions were already archived by the older workbook migration.
- All **356** new HR Business Process and Master Data rows remain exactly as they
  were (including deliberate admin edits and any prior individual retirements).
- The new PDF's **11 Integration** questions also remain unchanged, as do all
  non-HR questions and question-classification/process-catalog records.
- Historical and in-progress assessment snapshots, answers, scores, PDF reports,
  client domain assignments, and previous question wording remain unchanged.
  Old **existing drafts** can still contain earlier HR questions; only new
  assessment snapshots use the newly active bank.
- The archive is **idempotent**: rerunning the SQL does not change already
  archived records or reactivate previously retired new questions.

The migration refuses to run if the PDF import is missing/incomplete or if an
active question that will be kept depends on an older HR question by a
conditional rule. Fix the dependency first; the transaction rolls back without
retiring anything.

No frontend changes, data deletion, or Edge Function deployments are needed.
The original SQL import remains unchanged; the new archive migration is an
additional step. This patch does not operate on a connected live Supabase
project; applying it to your project is a separate deployment action.
