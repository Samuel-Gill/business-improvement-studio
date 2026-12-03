# Executive Summary remarks and recommendation status update

## Changes
- Blueprint label: **Recommendation Status**. Choices: Proposed, In progress, To be Reviewed, Completed. The legacy stored `Done` value is displayed as Completed and still accepted by the database. No existing recommendation history is rewritten.
- Report headings use title case, including Methodology And Limitations. Recommendation Status is included in the PDF action register.
- Admin dashboard > Review findings > Executive Summary Remarks: optional, up to 4,000 characters, saved explicitly. Clear the text and save to remove it. Remarks are client-facing, not internal notes. The existing PDF Helvetica font supports Latin-1; common smart punctuation is normalized and unsupported characters are replaced by `?` in the PDF. The database retains the original text including line breaks.
- Saved remarks live in `public.assessment_blueprint_edits.executive_summary_remarks`, with revision/audit entries in `public.assessment_blueprint_edit_history` (recommendation_id `executive-summary`). Existing RLS and admin-only RPC checks prevent unauthorized changes. Editing a released assessment requires withdrawing release first. A stale PDF cannot be released using a previous blueprint revision. No changes to assessment answers, scoring, notification triggers, Storage, or Edge Functions.

## Install on staging
From your repository, ensure staging is checked out and you have reviewed any local changes:

```sh
git switch staging
git status --short
git apply --check ~/Downloads/tsg-executive-summary-recommendation-status.patch
git apply ~/Downloads/tsg-executive-summary-recommendation-status.patch
npx vitest run src/tests/executiveSummaryDatabase.test.ts src/tests/executiveSummaryPdf.test.ts
npm test
npm run build
```

If patch context differs from your current repository, stop and resolve against the actual code rather than forcing it. Tests require the two clean baseline migrations in the repository, with historical SQL outside the active migration folder. The new database test uses the real clean schema and a local PGlite database with synthetic records. No hosted DB is contacted by tests.

Review, commit the changed files, then preview and apply the migration **before deploying the frontend**:

```sh
git add src/pages/BlueprintPage.tsx src/pages/ResultsPage.tsx src/components/admin/ExecutiveSummaryRemarksEditor.tsx src/services/cloudService.ts src/services/pdfService.ts src/services/recommendationService.ts src/services/reportPublishing.ts src/types/assessment.ts src/tests/executiveSummaryDatabase.test.ts src/tests/executiveSummaryPdf.test.ts supabase/migrations/20261203000000_executive_summary_remarks.sql TSG_EXECUTIVE_SUMMARY_SETUP.md
git commit -m "Add executive summary remarks and recommendation statuses"
./scripts/db-supabase.sh staging preview
./scripts/db-supabase.sh staging apply
```

Confirm the staging project reference `jymknfqjaipjjyzvgztn` and the expected pending migration `20261203000000_executive_summary_remarks.sql` (stop for unexpected migrations). No baseline replay, repair, include-all, or reset. If CLI access fails, authenticate to the authorized staging account. Do not share tokens.

```sh
git push origin staging
```

Test in staging: open a submitted assessment via Admin > Review findings; save multiline remarks; reload and confirm persistence; edit a recommendation and choose To be Reviewed or Completed; download an updated PDF; release findings and verify the client's downloaded stored PDF has the remarks and status. Confirm a client cannot edit remarks or access another client's report. Withdraw/re-release a test report and verify the new revision.

## Promote to production
Use your approved merge/deploy process. Prefer holding automatic frontend deployment until the DB migration is applied. The overlay read also tolerates the earlier schema, but new saves need the migration. Merge tested staging into main; ensure a clean checkout and access to the client's Supabase project; preview and apply:

```sh
git switch main
git pull --ff-only origin main
git status --short
./scripts/db-supabase.sh production preview
./scripts/db-supabase.sh production apply
```

Confirm `ewwbjfuqptwzqqakbimk` and the one expected new migration. Back up production first. Once migration succeeds, deploy the tested main commit in the client's Vercel project (or verify the automatic deployment is ready). No Edge Function redeployment or new environment variables are needed. Existing released PDFs stay unchanged; only withdraw/re-release if authorized to publish a replacement. Do not restore a previous release silently.

## Validation performed
TypeScript compilation, PGlite test logic using the clean schema, both PDF audiences, long-remarks continuation, and a synthetic PDF rendering passed in an isolated checkout. Standard Vitest/Vite execution was blocked by the uploaded Mac-native dependency bundle missing Linux Rollup; run all Vitest tests and the build locally before release. Patch was prepared from the originally supplied project source, not the live repository, and no hosted resources were modified.
