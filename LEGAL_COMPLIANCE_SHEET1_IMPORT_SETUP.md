# Legal & Compliance — Sheet1 question-bank refresh

## Scope / input and non-destructive behavior

Source: `TSG Legal Compliance Assessment Workbook.xlsx`, **Sheet1!E3:H114** only.
SHA-256: `868ad44c2ab21b66784849694696e2b2b0d0c3d79b037069e2989c6c3436d75b`.
The migration imports **60 Business Process** questions (`P001`–`P060`) and **48 Master Data** questions (`M001`–`M048`), in source order, with their exact Sheet1 question text. The new bank IDs are `LCP-P001`–`LCP-P060` and `LCM-M001`–`LCM-M048`; original workbook IDs are preserved in `sourceRecordId`.

- **Old Legal & Compliance questions are archived (`active=false`), never deleted.** All saved/frozen assessments, drafts, submitted answers, reports, release history, HR/Finance questions and process records remain unchanged.
- Business Process is grouped by the 30 source Business Process names (two questions each); Master Data is grouped under one Legal & Compliance Master Data area with 24 Data Objects (two questions each). Sheet1 labels the latter rows' Domain `Data`; the import intentionally maps them to the existing `legal` assessment domain and `master-data` Domain Element while retaining the source label.
- Sheet1 contains no response scale, weight, POPIT, subprocess or process-type field. Imported questions use existing maturity response, weight 1, and provisional `Management` process classification with `classificationNeedsReview=true`; no invented POPIT or subprocess. All 108 appear in Detailed assessment. Five Business Process questions are marked Quick-compatible solely to avoid breaking older Quick flows.
- The migration rejects conflicting new IDs, incomplete import data, unexpected catalog collisions or active questions outside the retired set with conditional rules depending on retired questions. Fix the dependency in Question Bank before retrying. Same-batch edits and retirements are preserved if rerun.

## Apply

From your current Git checkout, first run `git apply --check legal-compliance-sheet1-refresh.patch` and then `git apply legal-compliance-sheet1-refresh.patch`.

Before touching your hosted project, back up the database, test with local Supabase or a **separate staging project**, and confirm the current branch and already applied migrations. Apply **only** the new migration:

`supabase/migrations/20261103000000_import_legal_compliance_sheet1.sql`

It is intentionally numbered **after** the previous critical-security/consent migrations `20261031000000`, `20261101000000` and `20261102000000`. It also works if those patches have not yet been deployed, but coordinate migration order carefully. Never blindly replay earlier migrations, and do not run `db reset` on production.

Execute `supabase/verification/verify_legal_compliance_sheet1.sql` in Supabase SQL Editor and confirm 60/48 active imported questions, zero active old Legal records, 30 BP groups, one MD area and 24 data objects. Refresh the frontend; it already reads the active cloud question bank and does not require a Vercel build just to see the new records.

## Important: existing draft behavior

Existing assessments have frozen question snapshots. This migration **does not change them**: a draft started before the migration retains its old Legal questions and responses, while new assessments include the 108 new questions. Create a new assessment if a client needs the refreshed bank; don't rewrite or discard an old submitted assessment.

## Tests and rollback guidance

Run `npm ci`, `npm test`, `npm run typecheck`, `npm run build` on the patched checkout, ideally against the same security-patch state you plan to deploy. The new `src/tests/legalComplianceSheet1Import.test.ts` covers migration counts, exact source text, catalog relationships, previous assessment preservation, legacy Quick compatibility, dependency rejection and repeatability.

Git revert alone **does not undo database changes**. If there is a problem, prefer a carefully reviewed forward SQL migration that archives the new batch and reactivates the old Legal records **only where safe**, after taking a new database backup and checking assessments begun since deployment. Do not overwrite submitted snapshots, drop catalog records or delete reports to roll back. The migration changes neither auth policies nor Edge Functions.
