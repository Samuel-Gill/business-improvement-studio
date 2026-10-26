# Technical Infrastructure — workbook Process Assessment and scoped process dropdown

## Intended scope

Input: `TSG Technical Infrastructure Assessment.xlsx`, worksheet **Process Assessment**,
151 source questions with IDs `TI-01-01` through `TI-22-07`; 22 unique **Domain** values.
The worksheet's **Domain** column becomes **Business Process** and its **Process / Control**
column becomes the optional subprocess/control. All questions are under the existing domain
key `technology`, now displayed as **Technical**, and `business-process` domain element.
The workbook's **Technical Objects**, Dashboard, Risk Register and Scoring Guide are not
imported as questions (per the requested scope).

- All source question text is preserved verbatim (including original double spaces / missing words, e.g. `for the  landscape`).
- Evidence / Artifact becomes question supporting text and is retained in source metadata.
- Original `Medium`/`High`/`Critical` labels remain in metadata, and source numeric Weight
  is used as the assessment question weight. The empty source maturity cells are not prefilled.
- `Support` is the inferred legacy process type; the workbook does not specify the platform's process-type vocabulary. Import marks the new mappings for administrator review.
- Nine representative Technical questions retain Quick compatibility; all 151 are available for detailed assessments.

## Safety / data preservation

* The existing `technology` domain ID and existing client assignments **do not change**.
  The domain's label changes from `Technology & Digital` to `Technical` in the database and
  display constants. Stored `domainNames` in older assessment snapshots is never rewritten.
* **On first migration only**, previously active Technical questions are **archived**
  (`active=false`) rather than physically deleted. This prevents data loss and keeps previous
  question IDs available for audit/history while removing them from new assessments.
* Other domains, question content, assessment data, answers, and report rows are not edited.
* A conditional dependency on an old Technical question from another active question blocks
  the migration. Question ID or catalog mapping collisions also abort the transaction.
* Replaying a successfully completed import is idempotent. Administrator-retired imported
  questions stay retired and future custom Technical questions remain active.

## Apply in a working tree with previous patches

This variant targets a checkout without the security patch's shared-reporting type refactor.
Keep earlier Legal, OCM and SD imports in migration order. Check `git status`, take a
local Git commit and **back up your Supabase database** before running this migration.

```bash
git apply --check technical-infrastructure-process-and-filter-no-security-refactor.patch
git apply technical-infrastructure-process-and-filter-no-security-refactor.patch
npm run typecheck
npm test -- --maxWorkers=2 --hookTimeout=60000
npm run build
```

Apply only the next pending migration, **after** `20261105000000_replace_sd_sheet1_questions.sql`:

`supabase/migrations/20261106000000_refresh_technical_process_assessment.sql`

Run `supabase/verification/verify_technical_process_assessment.sql` in Supabase SQL Editor.
Expected fresh import: 151 questions, 22 Business Processes and 151 controls, zero active
prior Technical questions. A previously retired imported question reduces the active count
without changing the imported total. If another administrator has added a new Technical
question after migration, it remains active during subsequent migration replays.

## Manual acceptance test

1. Refresh the admin workspace and select **Technical** + **Business Process** in
   Questions → Add/Edit. The Business Process dropdown must show Technical processes,
   not every Legal, HR, OCM, Finance and Sales process.
2. Switch the domain to HR, then to Legal; check each list changes accordingly. Switch to
   Master Data; confirm it does not mix Business Process-only entries.
3. Edit an older retired Technical question: its original selected process remains visible.
4. Use **Show shared catalog (advanced)** to intentionally select a pre-existing shared
   process, or **Other / New Business Process** to create one. Save a question and verify it
   appears as relevant to that domain on the next edit.
5. Assign Technical to a test client and create a **new** detailed assessment. Confirm
   exactly 151 new questions, group/navigation labels and draft autosave; submit a properly
   completed assessment and verify reporting. Existing drafts keep their frozen snapshots.
6. Confirm any other domains, recent HR/Legal/OCM/SD questions, administrator review and
   notifications remain unaffected.

## Recovery

Because migration files are forward-only, reverting the Git change or Vercel build does NOT
reverse the database label or archived statuses. Prefer a reviewed corrective migration;
restore the archived Technical question IDs only after determining that doing so will not
create duplicate/new-assessment questions. Keep a database and Storage backup. Do not reset
production tables or blindly re-run previous question imports.
