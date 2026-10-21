# TSG Customer Service Question Bank Import

## Scope and source mapping

This patch adds **162** questions extracted verbatim from `Customer Service Content.eml`:

| Domain | Domain Element | Questions | Source ID policy |
|---|---|---:|---|
| Customer Service | Business Process | 72 (36 processes × 2) | `CS-P-01.1`…`CS-P-36.2` unchanged |
| Customer Service | Master Data | 80 (40 objects × 2) | `CS-M-01.1`…`CS-M-40.2` unchanged |
| Integration | Integration | 10 | Source omits IDs; assigned `CS-INT-001`…`CS-INT-010` |

**Mapping assumptions:** The source has no separate Master Data Area field, so all 40 objects are placed under a neutral `Customer Service Master Data` category; each retains its exact original object name in the existing Data Object catalog. The source gives one Business Process category and two distinct questions per process; we keep these as separate questions. The ten interface assessment rows belong to the already-established separate Integration domain; category is `Customer Service Interfaces`, and their source interface names are Integration Targets. POPIT is **left blank**, not changed to Unclassified. No Reporting Domain Element is invented.

The migration adds one active `Customer Service` assessment domain, available for administrator client assignment. It reuses existing question/validation/catalog infrastructure; no frontend changes are required if the earlier Collective Questions patch is installed.

## Installation

1. Back up project and Supabase database; commit existing local changes. Confirm that the earlier `20261026000000_collective_sales_mm_integration.sql` migration succeeded (the 329 questions, Integration domain and optional POPIT support exist).
2. Check and apply the Git patch from the project root:

   ```bash
   git apply --check TSG_Studio_Customer_Service_Questions.patch
   git apply TSG_Studio_Customer_Service_Questions.patch
   ```
3. Independently verify the manifest and SQL agree:

   ```bash
   node scripts/verify-customer-service-import.mjs
   npm ci
   npm run typecheck
   npm test
   npm run build
   ```
4. In **Supabase → SQL Editor**, execute the ENTIRE `supabase/migrations/20261027000000_customer_service_questions.sql` after taking a database backup. Do not run it a second time from a separately downloaded SQL file.
5. Run `supabase/verification/verify_customer_service_questions.sql` in SQL Editor, one `SELECT` at a time if the editor only shows the last result set.
6. Add **Customer Service** to a disposable client's assigned domains and test a fresh 152-question Customer Service assessment. Separately test the Integration domain: 10 additional questions (so 39 total Integration questions if the earlier 29 are still active).
7. Check the admin Question Bank for accurate source IDs, Data Objects, and blank POPIT. Existing assessments retain their original question snapshots. A frontend redeploy is **not required for the SQL-only import** if the Collective Questions frontend is already deployed.

## Expected database verification

- Customer Service new question batch: `162` total, `162` active, `162` distinct IDs, `0` populated POPIT IDs.
- Domain Element counts: `customer-service` Business Process = `72`, Master Data = `80`; `integration` Integration = `10`.
- Existing collective batch remains `329` total / active, unless an administrator has manually retired entries.
- Historical Finance and HR questions, prior snapshots, reports, and notifications remain unchanged.
- The existing Integration domain will have **29 + 10 = 39** active questions if no other modifications have occurred.

## Safety and rerun behavior

The SQL executes inside `BEGIN`/`COMMIT` and checks for conflicts before inserting. It creates a temporary staging table, inserts new prefixed catalog rows and questions, and does **not** retire, update, truncate or delete any existing question, assessment, response or report records. Conflicting IDs fail the transaction. Re-executing after success skips existing IDs without overwriting administrator edits, but the intended workflow is to run the migration only once. Do not delete older migration files.

No Edge Function, Google Apps Script, RLS policy or environment changes are needed. The new domain inherits the existing administrator domain-assignment and Question Bank access controls.

### Verification limitations

A manifest-to-SQL integrity test and clean Git patch application test have been run. Full TypeScript and Vitest execution in the artifact environment is blocked by unavailable `xlsx` and `@electric-sql/pglite` packages in the cached dependencies (these were requirements of the earlier GPT Work update). Run `npm ci` locally to restore your actual project's complete dependency tree and recheck. The SQL has not been run on your hosted Supabase database.
