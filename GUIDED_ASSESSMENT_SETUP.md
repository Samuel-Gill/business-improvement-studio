# TSG Guided Assessment & Client Scope — Installation Guide

This upgrade adds the sticky live progress header, domain navigation cards, process explanations/examples, question creation and classification, custom taxonomy, and admin-selected assessment areas per client. It preserves the existing Organization Profile and report-release workflow.

## 1. Choose **one** patch

**A — If the earlier Organization Profile / Review Release patch is already applied:**

`Business_Improvement_Studio_Guided_Assessment_Incremental.patch`

**B — If you are still on the exact ZIP you previously uploaded, without that patch:**

`Business_Improvement_Studio_Guided_Assessment_Combined_From_ZIP.patch`

Never apply both patches. Do not apply the earlier Organization Profile patch after using option B.

The patch was generated against your uploaded ZIP, not the original starter application. Changes made locally after that ZIP was uploaded can still cause normal Git conflicts: stop and share `git apply --check` output instead of using `--unidiff-zero` or forcing changes.

## 2. Back up and apply

In the project root (where `package.json` is located), make a backup or commit your current work, then place the chosen patch in that folder.

Option A:

```sh
git apply --check Business_Improvement_Studio_Guided_Assessment_Incremental.patch
git apply Business_Improvement_Studio_Guided_Assessment_Incremental.patch
```

Option B:

```sh
git apply --check Business_Improvement_Studio_Guided_Assessment_Combined_From_ZIP.patch
git apply Business_Improvement_Studio_Guided_Assessment_Combined_From_ZIP.patch
```

Check the TypeScript before database changes:

```sh
npm run typecheck
npm test
npm run build
```

If dependencies are missing, install them using `npm ci` first. Native packages in the uploaded ZIP were for macOS, so running the checks on your Mac is important.

## 3. Run the SQL migration(s) in Supabase

Go to **Supabase Dashboard → SQL Editor → New query**. Open the migration file(s) added by the patch, paste the complete SQL, and run **in this order**:

1. **Option B only, if not run before:** `supabase/migrations/20261014000000_organization_profiles_review_release.sql`
2. **Both options:** `supabase/migrations/20261015000000_guided_assessments.sql`

**IMPORTANT:** Do not rerun `20261013000000_initial.sql`. Your existing users, submissions, report-release decisions, and stored PDFs are preserved. The new migration updates existing question-bank *classifications only* when they are missing, with an explicit **Needs classification review** flag. It does not change historical question snapshots.

The new SQL enables RLS on domain, process and scope tables. Clients may read only active questions in their currently assigned domains; only admins can add questions, taxonomy entries, or edit client assignments. The database also checks that new assessment snapshots match assigned domains and published question definitions. This validation means **new frontend code and the migration must be deployed together**.

No Edge Function redeployment is needed for this feature. The existing Resend sender-domain configuration remains a separate task.

## 4. Launch and test

```sh
npm run dev
```

Sign in as **administrator**:

1. Open **Clients → Assessment configuration** for a test client.
2. Select only **People & Organization (HR)** and **Finance & Accounting**. Preview and save.
3. Open **Question bank → Add question**. Choose a domain, process type and category; add an explanation/example, optionally create a custom subprocess, then save. Test the **Needs classification review** flag on an existing question.
4. Confirm existing submissions are still visible and their release controls work.

Sign in as that **client** (preferably in a separate browser profile):

1. Refresh, open **New Assessment**, and verify that only **HR** and **Finance** are assigned.
2. Start a **Quick Assessment**. There should be 10 default questions (5 per domain) before any additional admin questions are published; the exact count reflects your current bank and assigned scope.
3. Verify the progress header counts **answered** questions, not the current question number. Click an answer, navigate between arrow-linked domain cards, refresh, and confirm the answer and last position remain.
4. Check each question's process type, explanation and practical example.
5. Submit a test assessment. The overview should show **Awaiting consultant review** and findings must remain unavailable.
6. As admin, select **Mark ready for review**; refresh the client account and confirm **My findings** and the downloadable PDF appear.
7. Check the PDF states the selected assessed areas and explicitly says other areas were not evaluated.
8. Change the client's assignment to **Operations only** and start another assessment. Previously created assessments must remain unchanged.

## 5. Assumptions and limitations

- A client with no saved scope is assigned **all currently active domains** by default; administrators can narrow it later.
- A new assessment snapshots only currently applicable questions in its selected domain(s), plus a frozen domain list. Existing assessments are not retroactively rescoped.
- Existing seeded questions receive **provisional** general process categories, clearly flagged for administrator review. They are not automatically asserted as precisely classified.
- Custom categories, process types, subprocesses and domains are stored centrally. Existing fixed-domain analytic labels fall back to the saved domain names for newly captured assessments; some legacy diagrams still use their original five-area consulting framework.
- The question editor supports the existing response types, optional options/scores, weight, order, required flag, comments and standard/informational scoring. Retiring a question affects future assessments only.
- Once submitted, report access remains subject to the existing administrator review-release RLS policies.
- Demo/local mode uses built-in process taxonomy and does not emulate a full multi-account admin-assignment service; Supabase is required for real per-client assignment and shared taxonomy changes.
- TypeScript checking and focused executable logic assertions were performed in the patch build environment. Full Vitest/Vite build and **live SQL/RLS testing must be performed on your machine/Supabase** because the provided `node_modules` contains macOS-native Rollup dependencies.
- Do not place `.env` files, API keys, service-role credentials, or real client assessment data in Git patches.
