# TSG Studio — HR Business Process Assessment import

This imports exactly the questions in the **HR Assessment** tab of `TSG_HR_Business_Process_Assessment.xlsx`. It does not read/overwrite the workbook's Executive Dashboard, Risk Register, Financial Impact, or other worksheet data.

## Workbook audit

- **90** distinct question IDs, `HR-01-01` through `HR-18-05`.
- **18** HR Function categories, five questions each.
- POPIT: **18 People**, **18 Organization**, **18 Process**, **18 Information**, **18 Technology**.
- All 90 have a worksheet target rating of **4** and a blank current rating; the target is preserved as `sourceTargetRating` reference metadata, not a client's actual assessment score.
- All 90 use **Assessment Domain: People & Organization (`hr`)** and **Domain Element: Business Process**.
- Each **HR Function** is added as its own **Process Category** within the existing process taxonomy; **POPIT Dimension** becomes **Transformation / Change Element**.
- No subprocesses are given in the worksheet; they are intentionally left unassigned. The workbook also has no filled-in evidence, owner, or recommendation values, so none of those are invented.

### HR Process Categories

| HR Function | Questions | Inferred legacy process type |
|---|---:|---|
| Workforce Planning | 5 | Management |
| Recruitment | 5 | Support |
| Onboarding | 5 | Support |
| Learning & Development | 5 | Support |
| Compensation | 5 | Support |
| Benefits | 5 | Support |
| Time & Attendance | 5 | Support |
| Payroll | 5 | Support |
| Performance | 5 | Management |
| Employee Relations | 5 | Support |
| Organizational Design | 5 | Management |
| Compliance | 5 | Management |
| Succession | 5 | Management |
| Retirement | 5 | Support |
| Offboarding | 5 | Support |
| HR Data | 5 | Support |
| Systems of Record | 5 | Support |
| HR Governance | 5 | Management |

The **legacy process type** is not a workbook column; the Support/Management assignments and practical category descriptions/examples are suggested consulting defaults to support the existing guided-question information card. They can be reviewed by TSG administrators. The workbook's **Domain Element is Business Process for every question**, regardless of this separate legacy process type.

## Quick versus Detailed assumptions

The spreadsheet doesn't distinguish Quick and Detailed assessment questions. To keep the existing quick/detailed product distinction:

- **Detailed Assessment:** all 90 questions.
- **Quick Assessment:** 18 questions—one representative question per HR Function. The selected question rotates across the five POPIT elements to avoid a People-only quick assessment. Quick distribution: 4 People, 4 Organization, 4 Process, 3 Information, 3 Technology.
- Every question uses the app's **1–5 Maturity** response format, **weight 1**, and allows Not Applicable. The target rating 4 is *not* automatically assigned as a response.
- Because the workbook's recommendation/evidence fields are blank, TSG Studio's existing generic HR recommendation rules remain in effect. Consultant review is still required.

If TSG prefers a different Quick subset later, edit the `quickAssessment` flag in Admin → Question Bank. This will affect only assessments created afterward.

## Installation

1. **Back up the Supabase database** or make a recoverable export of relevant tables, and commit/backup your existing React source. SQL changes can affect future assessment content.
2. Ensure the previous migration `supabase/migrations/20261020000000_question_classification_elements.sql` has **already succeeded**; it creates `question_classification_options`. If not, apply that migration first.
3. Place `Business_Improvement_Studio_HR_Workbook_Question_Import.patch` at the project root.
4. Run `git apply --check Business_Improvement_Studio_HR_Workbook_Question_Import.patch`. Only if it passes, run `git apply Business_Improvement_Studio_HR_Workbook_Question_Import.patch`.
5. Run `npm run typecheck`, `npm test`, and `npm run build` locally.
6. Open `supabase/migrations/20261021000000_import_hr_business_process_workbook.sql`, paste the **entire file** into Supabase Dashboard → SQL Editor, then select Run. This **publishes the imported questions in your cloud database**. A Git patch alone does not change the hosted database.
7. Open `supabase/verification/verify_hr_workbook_import.sql` in SQL Editor. Run the read-only queries, checking the expected counts and mapping.
8. Open Admin → Question Bank: confirm the new HR rows and categories. The old HR questions remain visible under **Retired** (they were not deleted).
9. Use a **new** client Quick assessment assigned HR and confirm it contains 18 HR questions. Use a **new** Detailed assessment assigned HR and confirm it contains 90. Test one question and its POPIT/category labels; verify scoring and admin findings release.

### Deployment

The question changes are delivered through the **Supabase SQL migration**. You don't need to redeploy Edge Functions, Gmail, or Vercel merely to publish this content. Redeploy Vercel only if you want the optional new `AssessmentQuestion` metadata typings compiled into your frontend build, or if other frontend changes are bundled.

## Preservation and failure behavior

- The migration uses one PostgreSQL transaction (`BEGIN` / `COMMIT`). If a check fails, no partial import should commit.
- Imported questions have **their exact Excel IDs and wording**. If an ID already belongs to an unrelated question, the migration stops rather than overwriting it.
- Existing active HR question-bank entries (including older custom HR questions) become `active=false`, but their IDs and JSON remain intact and **can be manually restored** from Question Bank if appropriate.
- **Other assessment domains and all client assignments remain unchanged.** No live assessment or report row is inserted/updated/deleted by this migration.
- Submitted assessments and in-progress drafts continue using their previously saved question snapshots; the refreshed bank affects **only newly created assessments**. Do not reset drafts, purge answers or rerun the original setup migration.
- The migration can be rerun without making duplicate questions. It will **not** overwrite any later modifications to imported questions, and it will not force-reactivate a question an administrator deliberately retired.
- Pre-existing PDFs remain unchanged. New reports for the imported HR content use the app's current scoring and recommendations, subject to consultant review.

### Important testing caution

A new HR-only **Detailed** assessment contains 90 required questions (Not Applicable is available). Expect a longer completion time. The source workbook's other analytical tabs are not imported as new application features; the current TSG reporting system remains unchanged.

Neither the database migration nor any files in this patch contain Supabase credentials, email addresses, environment variables, or actual client answers.

### Independent integrity check

Before applying the migration, run:

```bash
node scripts/verify-hr-workbook-import.mjs
```

This checks the SQL source offline (no credentials or Supabase access) for 90 distinct question IDs, 18 functions, all POPIT combinations, 18 Quick questions, the 4/5 target reference, and an atomic non-deleting migration. **The local demo-mode seed is intentionally unchanged; the new 90-question HR bank is published through Supabase cloud mode.**
