# TSG Finance & Accounting — Master Data catalog and question import

## Purpose and mapping

The supplied workbook `MasterData-Finance&Accounting.xlsx`, worksheet **Sheet1**, contains **40 distinct Data Objects** in **13 Master Data areas**. It contains object names, *not* assessment questions or POPIT classifications. This patch creates one newly authored, evidence-oriented maturity question per Data Object. TSG should review the wording for relevance to individual clients before publishing.

| Original workbook | Existing/new assessment storage |
|---|---|
| Domain = Finance & Accounting | `domain: finance` |
| Domain Element = Master Data | `domainElementId: master-data` |
| Master Data | `processCategoryId` pointing to a reusable **Master Data Area** record in existing `process_catalog`; frozen `processCategoryName` |
| Data Object | `dataObjectId` pointing to **new** `master_data_objects` catalog; frozen `dataObjectName` |
| No questions supplied | 40 independently written maturity questions using data governance/control concepts |
| POPIT not supplied | `transformationElementId: information`, an **explicit design assumption** because these questions assess data quality, ownership, accuracy and control |

This feature does **not** replace the Business Process category. The Add Question form labels the existing category selector **Master Data Area** when Domain Element = Master Data, **Reporting Area** when Reporting, and **Business Process** otherwise. The Data Object dropdown appears only for Master Data; administrators can add new objects under the selected area. Older finance questions without objects remain readable/editable. The underlying `processCategoryId` remains unchanged for compatibility.

**Important:** POPIT Information was intentionally selected based on the questions' subject matter; it was not stated in the Excel file. Administrators may change POPIT independently in the Question Bank. All 40 questions are required Detailed/Business Assessment questions with weight 1 and N/A permitted. No Quick questions are created. Questions don't assume clients use SAP.

## Sources supporting the authored assessment criteria

- SAP Help Portal — [Master Data Governance (Classic Mode)](https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/6d52de87aa0d4fb6a90924720a5b0549/56a57357f2b1aa6be10000000a4450e5.html): central stewardship, request-based changes, data quality rules, workflow and approval.
- SAP Learning — [Explaining Master Data Quality: Process and Rules](https://learning.sap.com/courses/sap-master-data-governance-on-sap-s-4hana/explaining-master-data-quality-process-and-rules): define, enter, monitor and improve data quality.
- SAP Learning — [Creating Business Partners](https://learning.sap.com/courses/purchasing-in-sap-s-4hana/creating-business-partners): identity and purchasing attributes for supplier/customer BP records.
- IBM — [Data Quality Dimensions](https://www.ibm.com/think/topics/data-quality-dimensions): accuracy, completeness, consistency, validity, uniqueness and timeliness.

These references informed the *question design*, not the workbook's original classifications. SAP terminology in object names is preserved from the source, but questions remain vendor-neutral.

## Important safety properties

- **All 79 active Finance Business Process questions remain active**; **all 90 imported HR questions remain active**. This migration does **not** retire, delete, or update any existing Question Bank row. Only 40 new `FIN-MD-001`–`FIN-MD-040` questions are inserted, along with 13 new process categories and 40 new Data Object catalog entries.
- No existing assessments, saved draft snapshots, answers, submitted results, reports, notification records, or organization profiles are changed.
- Data Object names are copied into question snapshots for future assessment historical accuracy.
- Catalog is stored in PostgreSQL, **not Supabase file storage**. The Excel workbook itself is **not uploaded or stored**.
- New catalog RLS permits reads and inserts only for authorized administrators. Database triggers ensure objects match active root areas and saved new Finance Master Data questions point to valid objects. No new Supabase Edge Functions, Google Apps Script changes, or secrets are needed.
- Migration runs in one transaction and validates all 40 records before commit. Re-running preserves existing imported questions and any subsequent administrator edits; no duplicate questions are created. Custom Data Objects persist across imports.

## Application steps

1. Back up your current Git project and **take a restorable Supabase backup**. Use the current project **after GPT Work Initial Consultations/Maturity Insights and the Finance Business Process patch**, not an older ZIP.
2. Run the Git verification command (from the project root):

   ```bash
   git apply --check Business_Improvement_Studio_Finance_Master_Data_Questions.patch
   ```

   If no errors, run:

   ```bash
   git apply Business_Improvement_Studio_Finance_Master_Data_Questions.patch
   node scripts/verify-finance-master-data-import.mjs
   npm run typecheck
   npm test
   npm run build
   ```

   If `git apply --check` fails, **STOP** and provide the current project ZIP to rebase the patch. Do not force application.
3. Verify that earlier classification and import migrations succeeded, in this order:
   - `20261020000000_question_classification_elements.sql`
   - `20261021000000_import_hr_business_process_workbook.sql`
   - `20261022000000_consultations_and_maturity_insights.sql` (if GPT Work installed)
   - `20261023000000_finance_business_process_question_import.sql`
4. In Supabase SQL Editor open `supabase/migrations/20261024000000_finance_master_data_questions.sql` from the **patched project**. Paste the **entire script** and Run once. It creates one admin-protected permanent table and a session-private temporary staging table. SQL Editor's RLS warning for **temporary** tables is not applicable to the permanent `master_data_objects` table, which the SQL explicitly enables RLS on. Check the statement before selecting any warning option.
5. Verify using `supabase/verification/verify_finance_master_data.sql`, running each SELECT separately in SQL Editor. Expected: **40 imported Master Data questions (40 active), 13 Master Data areas, 40 distinct Data Objects, POPIT Information = 40; existing Finance Business Process questions still 79 active.** The existing retired questions remain retired. Catalog RLS must be enabled.
6. Redeploy the React frontend to Vercel. In Admin → Question Bank → Finance & Accounting, confirm `Domain Element = Master Data`, `Master Data Area`, `Data Object`, and POPIT Information for the new questions. Try adding and saving one custom Data Object with a test question.
7. Assign Finance & Accounting to a disposable client, start a **new** Business Assessment, and verify **119 Finance questions** if all 79 Business Process and all 40 Master Data questions remain active. Previously started/saved assessments keep their frozen original question sets.
8. Test submission, consultant review, findings release, private report download, and all three existing Gmail notifications. In Organization Maturity Insights verify the new Data Object filter and grouping work for newly submitted assessments.

## Recovery

- If SQL fails inside the transaction, it rolls back the entire import. Fix the error before running again; the transaction does not delete historical data.
- The database does not automatically roll back when reverting a Git patch. **Do not drop `master_data_objects` or remove imported questions after real assessments use them**. Disable the imported questions only after reviewing any dependent assessment snapshots and reporting needs; retain historical rows.
- The migration is additive, but frontend must be redeployed for the new Data Object UI. No Edge Function or Gmail redeployment is required.

## Local test limitations

The standalone Node verifier checks all 40 data objects and their authored questions against the SQL, including no destructive Question Bank statements. Complete `npm run typecheck`, Vitest, and Vercel build checks must be run in an environment with the project dependencies installed.
