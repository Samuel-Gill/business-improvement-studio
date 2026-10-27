# TSG — Collective Sales & Distribution, Materials Management and Integration import

## Scope and source fidelity

This patch combines four original email messages (including the earlier Sales & Distribution email), not four separate database deployments. It includes **329 newly published maturity questions** in three **separately assignable Assessment Domains**:

| Assessment Domain | Domain Element | New question records | Source ID policy |
|---|---|---:|---|
| Sales & Distribution | Business Process | 80 | `SD-001`–`SD-080`, exact original IDs and exact original question wording (normalized whitespace) |
| Sales & Distribution | Master Data | 40 | `SD-MD-001`–`SD-MD-040`, exact original IDs and exact original question wording |
| Materials Management | Business Process | 90 | 30 source process IDs (`MM-P-001`–`MM-P-030`) × 3 original questions, identified as `MM-P-001-Q1` etc. |
| Materials Management | Master Data | 90 | 30 source object IDs (`MM-M-001`–`MM-M-030`) × 3 original questions, identified as `MM-M-001-Q1` etc. |
| Integration | Integration | 10 | `SD-INT-001`–`SD-INT-010`, exact original IDs and original wording |
| Integration | Integration | 9 | `I-001`–`I-009`, **new questions authored from FI Updated interface descriptions** |
| Integration | Integration | 10 | `MM-I-001`–`MM-I-010`, **new questions authored from MM interface descriptions** |
| **Total** | | **329** | |

The **Finance & Accounting / Business Process 79** questions from `FI Updated.eml` were compared against the earlier `FIN-BP-001`–`FIN-BP-079` migration. **All 79 process names and question texts match exactly**. They are **not imported again** and their existing IDs are **not renamed**. The 40 Finance Master Data objects in `FI Updated.eml` match the previously imported 40 objects in `FIN-MD-001`–`FIN-MD-040`; those questions and their previously approved, consultant-authored wording are **preserved**. This also prevents the overlapping `F&A 001` source references (appearing in both Finance sections) from becoming duplicate primary keys. The patch verifies the presence of the prior Finance imports before making any changes.

The `MM Update -Questions` email provides **two separate tables, each with 30 rows of three questions**. The patch aligns them **by row order** to the 30 Business Process IDs and 30 Master Data IDs in `Materials Management (procure to pay) and a few updates.eml`. The subjects and question content were cross-checked for logical alignment. The original individual questions are not condensed or rewritten.

The Materials Management email lists master-data **objects** and descriptions but does **not** specify a parent Master Data Area. A single reusable area named **Procurement & Materials Master Data** is introduced as a transparent implementation assumption. Each object remains individually filterable through the existing Data Object catalog. For Sales, the email's `Business Process Object` becomes the existing **Subprocess / activity** field, while `Master Data Object` is the **Master Data Area** and `Master Data Type` becomes the **Data Object** field.

For Integration, the source Category / Integration labels become a **process category** and the assessed enterprise module/data-flow endpoint becomes an **Integration Target** (the existing subprocess relationship). Three integration groups are created: Cross-Module Integration (from Sales), Finance & Accounting Interfaces, and Materials Management Interfaces. No duplicate or conflicting IDs are reused.

The source does **not** provide POPIT. The 329 new questions are stored with **no POPIT values or names**. This is distinct from the legacy Finance questions previously marked Unclassified; those records and classifications remain unchanged. They are flagged **Needs classification review** (without inventing a POPIT value). Administrators may optionally assign POPIT later. Domain Element remains mandatory; POPIT validation remains active for nonblank values. Question Bank and Maturity Insights can still group the questions by domain, category, activity, and Data Object without POPIT.

## Data protection

The new SQL is additive, transactional and ID-collision guarded. It creates 3 new domain rows, 1 reusable Domain Element classification, new process/subprocess catalog rows, 70 Data Objects, and 329 question rows. It **does not delete, retire or rewrite any existing Question Bank row**, Finance or HR questions, active/retired status, assessment drafts, submitted assessment snapshots, saved answers, profiles, PDF reports, release decisions, consultant reviews, consultation records, or Gmail notification records.

Existing assessment snapshots remain frozen. New assignments are **not** automatically added to existing clients; assign Sales & Distribution / Materials Management / Integration using the usual admin client-scopes interface after confirming that new questions are published. The import sets Detailed/Business Assessment to true, Quick false, maturity scoring, weight 1, required true and N/A allowed. The client can still skip questions that do not apply using existing N/A controls. Some historical Material and Integration questions use vendor-specific terminology preserved from the source material. Review their suitability before use with customers on other platforms.

The question importer does **not upload the original emails or spreadsheets to Supabase Storage**. The email content is normalized into Question Bank metadata and catalog entries. No private email addresses or credentials are included in the migration or patch.

## Installation order

1. **Back up** Git and a restorable Supabase database backup. Confirm the current project includes the earlier username, classification, HR 90, GPT Work consultation/analytics, Finance Business Process 79, Finance Master Data 40, Question Bank Filters, and Initial Consultation Delete patches. The latest noneditable-text cursor fix is compatible but not a prerequisite.
2. Download the **single Git patch** into the project root. Run `git status --short` and resolve any unrelated edits first. Then:

   ```sh
   git apply --check TSG_Studio_Collective_SD_MM_Integration_Questions.patch
   git apply TSG_Studio_Collective_SD_MM_Integration_Questions.patch
   node scripts/verify-collective-question-import.mjs
   npm ci
   npm run typecheck
   npm test
   npm run build
   ```

   If `git apply --check` fails, **STOP**. Do not use `--reject`, `--unidiff-zero` or force the patch. Provide the *current* project ZIP so this patch can be rebased against the exact files.
3. In Supabase SQL Editor, run the **entire** `supabase/migrations/20261026000000_collective_sales_mm_integration.sql` file exactly once. This must run **after** `20261025000000_delete_initial_consultation.sql` (as well as the 20261020–24 classification and Finance imports). The SQL uses `BEGIN`/`COMMIT` and a temporary staging table; a SQL Editor warning about that *temporary* table not having RLS is expected. **All permanent tables retain their existing RLS policies; no new permanent public tables are created.** Check the SQL before accepting any warning. You can use the separate SQL download *instead of*, not in addition to, the migrated file.
4. Run the read-only checks in `supabase/verification/verify_collective_sales_mm_integration.sql`, **one SELECT at a time** (Supabase usually displays only the final result of a multi-SELECT run). Expect 329 total active imported questions, of which 120 Sales, 180 Materials, 29 Integration, 70 Data Objects (40 Sales + 30 MM), 8 Sales Business Process categories, 4 Sales Master Data areas, 30 MM Business Process categories, 1 MM Master Data area and 3 Integration categories. All 329 questions must have blank POPIT. Existing Finance 79+40 and HR 90 remain present, with their existing active/retired statuses intact.
5. Redeploy the updated frontend to Vercel. **No Edge Function, Google Apps Script, Gmail secret or Supabase Storage changes are needed.**

## Acceptance tests

- **Admin / Question Bank:** Select Sales & Distribution, Business Process → Sales and Pre-Sales → Customer Inquiry Management. See `SD-001` with its exact source question text. Switch to Master Data → Business Partner and Customer → Business Partner. See `SD-MD-001`. Edit a new question, confirm POPIT shows “Select POPIT (optional)”; save unchanged; assign People or Information, save; clear POPIT, save; both changes should persist.
- **Admin / Questions:** Select Materials Management and Business Process → Procurement. See three questions `MM-P-001-Q1`/`Q2`/`Q3`. Select Master Data → Procurement & Materials Master Data → Material Master. See `MM-M-001-Q1`/`Q2`/`Q3`.
- **Admin / Integration:** Select Integration → Integration Domain Element → Cross-Module Integration → Finance & Accounting. See `SD-INT-001`; look for Finance Interfaces `I-001` and MM Interfaces `MM-I-001`. The filters must not incorrectly classify these as Sales or Finance questions.
- **Client scope:** Assign a *disposable* client Sales & Distribution only; a fresh Business Assessment should contain **120 Sales questions**. Separately assign Materials Management only (180) and Integration only (29), verifying question list and progress. Do not submit hundreds of test answers from a real client.
- **Saved drafts:** Answer one question, navigate home and return; draft resumes. An assessment opened without answering remains hidden from Continue. Existing submitted assessments/reports stay accessible and do not gain new questions.
- **Analytics:** After a test submitted assessment, administrator maturity insights should have the three new domain filters, separate Domain Elements, and their categories; missing POPIT is not interpreted as Process or Technology.
- **Regressions:** Confirm Finance = 79 Business Process + 40 Master Data questions, HR import = 90, all three existing Gmail notifications and findings release remain unchanged. Initial Consultation import/delete still works; no email attachment storage is involved.

## Post-installation warnings and rollback

This work intentionally adds **329 required questions** across three optional, independently assigned domains. Assessing all three together means 329 questions. Plan client scope carefully before assignment; N/A remains allowed. No existing client receives these domains automatically.

On migration error, PostgreSQL rolls back the whole transaction (including the changed validation function). Do not run only part of the SQL. Once the migration is successful, a frontend rollback alone may hide the new editor controls but will not remove the new data. **Do not run manual DELETE/TRUNCATE or drop the new domains**: historical client snapshots may already reference them. If rollback is essential, restore a verified database backup or plan a separate audited retirement migration that preserves records.

The sample question words for 19 FI/MM integrations are **consultant-authored from descriptions**, not represented as exact quotations of the emails. Administrators should approve them before first client use. Everything else in this patch comes from the provided source questions, normalized for email-only whitespace.
