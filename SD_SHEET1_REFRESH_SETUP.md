# SD Sheet1 replacement — safe deployment

**Source:** `TSG SD Assessment_Workbook.xlsx`, tab **Sheet1**, SHA-256 `1ca326ae08a3d4d865657f2390481fd90fbc4ad37805ea3a36ebae822f28ea64`.

The workbook contains **80 Sales & Distribution Business Process questions**, **40 Sales & Distribution Master Data questions**, and **10 SD-specific Integration questions** (130 total). The new IDs use `SDR2-*` to avoid reusing historical IDs; original workbook source IDs remain in `sourceRecordId`.

## What happens

1. The migration adds the 130 new question rows with the workbook's **exact wording**, source row number, classification and separate taxonomy records.
2. It **permanently deletes** the old 120 Sales & Distribution questions (including retired/custom rows, if any) and the 10 old SD-specific Integration questions. It does **not** delete other Integration questions, other question banks, clients, assessment rows, frozen question snapshots, answers, reports, or notifications.
3. After a successful run, new detailed assessments assigned **Sales & Distribution** contain 120 questions. The 10 integration questions belong to the existing **Integration** assessment domain and are included only when it is also assigned.
4. Eight representative SD Business Process questions are included in legacy Quick mode; full/detailed mode includes all source questions. The process type is Operational for Business Process and Support for Master Data/Integration, provisionally subject to admin review.
5. Old SD-specific catalog records are removed **only** after verifying that other questions do not use them. Reusable process types and other domains' catalog data are unchanged.

**Important source-quality note:** Sheet1 itself contains visibly incomplete phrases such as `supported by  without unnecessary manual work?` and `flows with  FI documented`. They have been reproduced verbatim in the new questions. Review/correct them through the admin question editor after deployment if desired; the migration deliberately does not fabricate missing wording. No generic cleanup of unrelated question-bank text is performed.

## Safe procedure

1. Save a manual **database backup** (roles, schema and data) and separately back up important Supabase Storage files. Record a Git commit/tag before deployment.
2. From a clean Git checkout matching the supplied repository, run:

   ```bash
   git apply --check /path/to/sd-sheet1-question-bank-replacement.patch
   git apply /path/to/sd-sheet1-question-bank-replacement.patch
   ```

3. Verify the migration sequence. Previous patches for security/consent, Legal & Compliance and OCM may already be present; do not run unrelated migrations blindly. This migration is **`supabase/migrations/20261105000000_replace_sd_sheet1_questions.sql`**. Test against a local or staging Supabase first.
4. Apply the complete migration **once** as database owner, via Supabase migration tooling or SQL Editor. Its `BEGIN`/`COMMIT` wrap data changes; failures abort the replacement and leave previous questions intact. If SQL Editor shows an aborted transaction, run `ROLLBACK` before inspecting or retrying.
5. Run `supabase/verification/verify_sd_sheet1_refresh.sql`: expect 80 + 40 + 10 newly imported questions and **zero** legacy SD rows. The counts of historical assessments should stay the same as before deployment.
6. Create a new test detailed assessment with Sales & Distribution assigned; verify 120 questions and a further ten only when Integration is assigned. Confirm draft autosave, submission, scoring and reports. Existing drafts should retain their frozen snapshots.

## Guardrails and recovery

- The migration refuses unexpected incomplete old baselines, ID collisions, invalid source rows, cross-domain conditional dependencies, and reused SD taxonomy. It will not silently erase potentially incompatible live edits.
- Existing saved drafts and submitted reports retain the old question wording by design. **Do not delete them to make this import pass.** They are not touched by the migration.
- The migration is rerunnable for verification and does not reactivate questions manually archived afterward. It does not automatically restore permanently removed rows. **Rollback requires the pre-deployment database backup or a carefully reviewed forward-recovery migration**; reverting Git code alone is not sufficient.
- No Vercel/Edge Function changes are required. Only the SQL database migration changes the cloud question bank; copying the Git patch without applying SQL will not update Supabase.
- The migration deliberately does not change other domains' questions, Storage policies, authorization, HR imports, notifications, or UI code.
