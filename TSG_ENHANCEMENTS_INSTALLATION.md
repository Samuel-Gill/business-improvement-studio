# TSG Business Improvement Studio — enhancement installation guide

This patch adds Initial Consultations, Organization Maturity Insights, one full Business Assessment starting flow, and answered-only saved drafts. Apply it to the supplied `business-improvement-studio(3).zip` source. The uploaded repository was clean at commit `91f4d1b` (`updated HR questions`).

## Before you begin

1. Keep the original ZIP in a safe place. Make a separate copy of your current project folder, including its configuration files. Never commit or share environment files or credentials.
2. In Supabase, confirm a current database backup is available and that you can restore it. Use your project's backup/PITR facilities or your normal tested PostgreSQL backup process. Back up private report files separately if your backup process does not include Storage objects.
3. Record current counts of clients, submitted assessments, active/retired questions and the HR import. Do not assume fixed totals: production can differ from the source migrations.
4. Prefer a staging project first. Do not point automated tests at production. The included database tests create an isolated, in-memory PostgreSQL instance and never use your Supabase credentials.
5. Install Git and Node.js meeting the existing requirement, **Node 20.19 or newer**. Use `npm ci`, not the Mac `node_modules` bundled in the ZIP. Fresh installation selects the correct native packages for your operating system.

No new environment variables, Storage bucket or Edge Function deployments are required.

## Apply the patch

Put `TSG_Studio_Initial_Consultation_Maturity_Analytics_Assessment_Updates.patch` next to your project directory. Open a terminal **inside** the directory containing `package.json` and `src`.

```bash
git status --short
git apply --check ../TSG_Studio_Initial_Consultation_Maturity_Analytics_Assessment_Updates.patch
git apply ../TSG_Studio_Initial_Consultation_Maturity_Analytics_Assessment_Updates.patch
npm ci
npm run typecheck
npm test
npm run build
git diff --check
```

Adjust `../` if you saved the patch elsewhere. `git apply --check` should print nothing and return success. If it fails, stop and confirm that you are using the exact uploaded source version and have not already applied this patch. Do not force it, use `--reject`, or use `--unidiff-zero`. Keep unrelated local work in a separate checkout or backup before applying.

The npm lockfile pins the added dependencies. Excel parsing uses SheetJS CE **0.20.3** from its official distribution URL, plus `fflate` **0.8.3**. The development-only PostgreSQL test dependency is PGlite **0.3.14**. An internet connection to npm and `cdn.sheetjs.com` is needed for a fresh installation. The production frontend does not download or execute scripts from the SheetJS CDN at runtime.

The existing large-bundle warning and two upstream Zod comment-annotation warnings may appear during a successful production build. The new administrator pages are loaded on demand.

## Apply the database migration before releasing the frontend

All existing migrations must already be applied in filename order through:

```text
20261021000000_import_hr_business_process_workbook.sql
```

Then apply **only the new migration**:

```text
supabase/migrations/20261022000000_consultations_and_maturity_insights.sql
```

In Supabase Dashboard, select the correct staging/project database, open SQL Editor, paste the complete new SQL file, and run it once. Its `BEGIN`/`COMMIT` transaction rolls everything back on an error. The filename follows the uploaded repository's sequence; its date does not schedule execution. If you use Supabase CLI instead, review `supabase migration list` and the pending migrations first; use your normal reviewed migration deployment process.

The migration creates:

- `initial_consultations`: client UUID, original identity/organization references, import metadata, review summary and progress counts.
- `initial_consultation_items`: immutable imported questions/answers, consultant remarks, optional scores and review revisions.
- `initial_consultation_audit`: administrator, timestamp and previous/new review values.
- Administrator-authorized RPCs for username search, atomic import, item reviews, consultation summaries and paginated assessment analytics.
- RLS policies permitting consultation reads only for active administrators. Authenticated users receive no direct consultation write privileges; RPCs validate all writes and check the administrator again.
- An assessment insert/type guard requiring new `detailed` assessments, rejecting duplicate question IDs and preventing historical type changes. Existing Quick drafts still save and submit through UPDATE.
- A submitted-assessment index for analytics.

It replaces the existing domain-archive function with the same implementation except that its obsolete requirement to retain a Quick question is removed. Its existing administrator authorization, historical-record preservation and draft/archive behavior remain in place.

**Existing business rows are not updated, deleted or reseeded by this migration.** It does not alter question-bank flags, imported HR questions, retired questions, answers, historical question snapshots, organization profiles, findings releases, reports or notification records. Review/import RPCs change data only when an administrator uses them after deployment.

After migration, run the read-only checks in:

```text
supabase/verification/verify_studio_enhancements.sql
```

Confirm RLS is enabled on all three new tables, `anon` cannot execute the new RPCs, authenticated consultation grants are SELECT-only, the new assessment trigger exists, and original data counts still match your pre-deployment observations. SQL Editor's database-owner access bypasses RLS; use signed-in client sessions for the access tests below.

### If migration fails

Save the error, confirm that all prerequisite tables/functions and previous migrations exist, and correct the underlying prerequisite or SQL issue before rerunning the entire new file. Do not rerun initial seed/import migrations blindly. The new migration is repeat-safe for its own objects; an interrupted transaction does not leave half an import or half the schema installed.

If frontend deployment needs reversal, redeploy your backed-up frontend while retaining the additive tables and audit data. The database still rejects new Quick assessments; keep the old frontend's Quick entry point disabled during that rollback. `git apply -R --check PATH_TO_PATCH` and then `git apply -R PATH_TO_PATCH` can reverse untouched source changes in a checkout. This does **not** reverse the database migration. Do not drop consultation tables or restore production backups without reviewing any newly created client work.

## Redeploy Vercel

1. Review the changed files, then commit the patch in your normal repository workflow.
2. Confirm Vercel retains the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Use the same Supabase project to which you applied the migration. Do not put a service-role key in a `VITE_` variable.
3. Deploy your reviewed branch through the existing Vercel project. Build command remains `npm run build`; output directory remains `dist`.
4. Leave existing Supabase Edge Functions, Gmail/Google Apps Script deployments and notification/report secrets as they are. This enhancement does not change them.
5. Complete the following staging checks before directing normal client traffic to the deployment.

## Administrator checks

### Initial Consultations

1. Sign in with an active administrator account. Open **Initial Consultations** from the sidebar and choose **Import Consultation**.
2. Search for a known username such as `TSG01`, select the result, and verify its person and organization. An inactive account cannot receive a new import until reactivated. The server verifies the selected UUID and username again at commit.
3. Choose a plain `.xlsx` workbook. Select the worksheet and the row containing column headings. Map the question column and any reference, answer, topic or notes columns. Arbitrary headings work through manual mapping.
4. Review the paginated preview and all errors/warnings. Test a multiline answer, blank row and unanswered question. Duplicate references and malformed rows must block import. Formula cells require usable cached values and show warnings; formulas and macros are never executed. For stale/missing formula results, paste values in Excel and upload again.
5. Confirm the import. Reload the detail URL and verify the original question/answer text and order remain intact.
6. Save remarks, leave some scores blank, score another question, and mark questions reviewed. Sign out/in and confirm that saved progress remains. Save general observations separately. Every question must be reviewed before the consultation can be marked **Reviewed**.
7. Edit a previously reviewed question. Its consultation reopens as **In Review**, and the prior/new values are retained in audit history. A stale edit from another tab must fail rather than overwrite a newer review; use **Reload saved review** after preserving any unsaved text you need.
8. Repeat the same import for the same client/date/worksheet. It must open the existing record and preserve its review. A different consultation date or changed content creates a separate consultation.

Import limits: 5 MiB compressed workbook, 30 MiB declared expanded ZIP contents, 2,000 archive entries, 20 worksheets, 64 columns, 50 possible heading rows, 2,050 total worksheet rows, 2,000 imported questions and 8 MiB extracted text. Each question/answer/note preserves up to Excel's 32,767-character cell limit; references are limited to 200 characters and topics to 1,000. No original workbook is retained. Consultation ratings remain completely separate from assessment maturity scores.

### Organization Maturity Insights

Open **Organization Maturity Insights**. It includes submitted assessments belonging to client accounts, including inactive clients and historical Quick submissions. Drafts, administrator-owned assessments and demo examples are excluded.

Check Assessment Domain, Domain Element, Process Category, POPIT/custom Change Element, Subprocess, organization, industry, account status, UTC submission date and findings-release filters. Active taxonomy options and historically observed/archived classifications are available. Empty selections show useful empty states; missing data is never scored as zero. Category/subprocess names come from frozen labels where available; legacy IDs remain visible when the original label was not captured. The HR import's stored function names remain usable without rewriting its records.

Default comparisons use the latest submission per client account **within the date/account/release/industry filters**, chosen **before question filters**. If the latest survey covers Finance only, filtering to HR will not silently use an older HR survey. Use historical mode explicitly to inspect earlier submissions.

Within each assessment, question/domain weighting comes from the unchanged `analyzeAssessment`/`scoreQuestion` services. Historical mode first averages assessment scores within each organization, then gives organizations equal weight. Overall and dimension scores exclude unscored responses. Coverage is scored visible questions divided by all visible questions, including informational/uncertain ones. Averages are unavailable when no scored data exists; sample sizes remain visible.

Select an organization in the comparison table to focus the charts, inspect its submitted history and open existing results pages. Trend charts deliberately use **all** matching historical submissions, independently of the latest/all comparison sample. Cohort trends average each period with equal organization weighting; individual-organization trends use each submission and require at least two scored points. Changed cohort/scopes do not establish improvement.

One client account UUID is one organization in this schema. Accounts with identical organization names are not automatically merged. The questionnaire comparability indicator compares actual selected snapshot definitions, not the timestamp-style cloud question-bank version label. Different questionnaires/scopes require consultant interpretation; the indicator is not a statistical adjustment.

The endpoint returns 250 records per request using a stable UUID cursor, and continues until exhausted. It omits contact fields, answer comments and evidence data. Scores are aggregated and memoized in the administrator browser so the existing TypeScript scorer remains authoritative. The existing workspace bootstrap also loads assessment records; very large datasets remain browser-memory bound. At larger scale, introduce a reviewed server aggregation strategy or background export that is proven equivalent to the existing scorer. Concurrent new submissions may require Refresh to appear in the current paged read.

## Client and regression checks

- Sign in with a username/password client, then a legacy email/password client. Confirm Organization Profile onboarding still works and assigned domains are enforced.
- Open Business Assessment. Only **Start Assessment** is offered for new work; manually adding `?type=quick` to the organization route must still create Detailed. The database must reject a direct new Quick INSERT as well.
- Start and immediately leave through the TSG logo: no Continue card. Browse domains without answers: still no Continue card. Empty pre-existing drafts are hidden and remain in the database.
- Answer one question, including **Not Applicable** or **Don't Know / Needs Review**, then click the logo. Reopen Continue and verify the answer and resume position. A failed save must display an error and keep logo navigation on the current page until retry succeeds.
- Answer all visible questions: resume should say **Review & submit**. Submit: it disappears from saved drafts and appears in submitted history.
- Confirm existing Quick and Detailed findings still use their original snapshots, remain behind release controls, and download under existing permissions. Verify reports while the client is active, pending release, released and inactive.
- In a client session, enter both new admin URLs manually. They must redirect out. Using the client's authenticated Supabase API session, SELECT from each consultation table must return no rows; calling import/review/analytics RPCs must fail. Direct writes must fail for clients and for normal admin REST table access.
- Submit a designated test assessment and verify the client receipt and administrator alert in the actual mailboxes. Release findings and verify the client findings-ready email. Confirm retries/status controls and private PDF downloads still work. The automated tests verify event creation and authorization; actual Gmail delivery requires this live check.
- Confirm custom domains/archive/restore, Question Bank editing and retired/imported HR data still behave as before.

Local/demo mode keeps its existing assessment, scoring and report behavior. The new consultation and cross-client analytics sections require Supabase and do not invent local production data or fall back when cloud requests fail.

See `TSG_ENHANCEMENTS_VERIFICATION.md` for executed checks, limitations, change summary and patch-compatibility evidence.

## Primary implementation references

- [Supabase database function security](https://supabase.com/docs/guides/database/functions)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [SheetJS official package distribution](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/)
