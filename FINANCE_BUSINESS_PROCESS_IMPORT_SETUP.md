# TSG Finance & Accounting — Business Process question import

## Source and mapping

The supplied Markdown contains **79 Finance & Accounting questions**, with **79 distinct Business Process values**. Questions and process names are copied verbatim into `data/finance_business_process_source.json`; generated SQL retains their exact wording, including original grammar.

| Source column | Supabase Question Bank |
|---|---|
| Domain = Finance & Accounting | `domain: finance` |
| Domain Element = Business Process | `domainElementId: business-process` |
| Business Process | `processCategoryId` referring to a newly added `process_catalog` row; the question also retains `processCategoryName` and `subcategory` |
| Assessment Question | `question` (original text) |

**Important missing source field:** No POPIT / Transformation & Change Element was supplied. Assigning POPIT `Process` from Domain Element `Business Process` would be misleading. The migration inserts a reusable `Unclassified` change element, maps imported questions to it, and sets `classificationNeedsReview: true`. Administrators can assign a real POPIT dimension in Question Bank later. **No subprocess** is inferred.

The original `processTypeId` is a separate legacy relationship used by process catalog validation; `Support` is assigned to these Finance categories as an explicit technical default, not as a classification asserted by the source. The new Business Process label is a **UI rename only**. Database keys (`processCategoryId`, `process_catalog`) remain unchanged to protect older data and analytics.

Each question uses the current 1–5 maturity scale, is required, allows comments and N/A, has weight 1, and is enabled for **Business Assessment (Detailed)**. No Quick questions are created. These defaults are assumptions because the source does not specify response settings.

## What changes and what does not

- **Old Finance questions:** marked `active=false` rather than deleted, including previously created custom Finance questions. They remain visible under Retired.
- **New Finance questions:** 79 active questions after the first successful import, under the existing Finance & Accounting domain.
- **All other domains (including 90 imported HR questions):** unchanged.
- **Existing saved drafts:** their frozen question snapshots and existing answers remain unchanged, even when the question bank is updated. A saved draft will not suddenly acquire new questions.
- **Submitted assessments, reports, maturity scores, notification records, released PDFs, and authentication:** untouched.
- **Analytics:** new assessments have individual Business Process categories, while imported POPIT is explicitly Unclassified until TSG reviews it.
- No Supabase Storage use or new Excel files are involved. No live Supabase change happens until the SQL is executed manually.

## Installation steps

1. **Back up** your project and take a **restorable Supabase database backup** before editing the question bank. Confirm no real client is currently in the middle of creating a new Finance assessment during the migration.
2. Ensure the **question classification migration** `20261020000000_question_classification_elements.sql` and **HR import** `20261021000000_import_hr_business_process_workbook.sql` have succeeded. If you installed GPT Work's **Initial Consultations & Maturity Insights** patch, also apply its migration `20261022000000_consultations_and_maturity_insights.sql` first.
3. Place `Business_Improvement_Studio_Finance_Business_Process_Import.patch` at your project root and run `git apply --check Business_Improvement_Studio_Finance_Business_Process_Import.patch`. If clean, run `git apply Business_Improvement_Studio_Finance_Business_Process_Import.patch`.
4. Run `node scripts/verify-finance-business-process-import.mjs`, `npm run typecheck`, `npm test`, and `npm run build` locally. Resolve any errors before changing your database.
5. In Supabase **SQL Editor**, open `supabase/migrations/20261023000000_finance_business_process_question_import.sql`, copy the **entire file**, and execute it **once**. The migration is transaction-wrapped: it either publishes everything or rolls back on an error. If the editor detects temporary-table creation, **Run without RLS** is appropriate only for this specific script because the temporary table is session-private and automatically dropped at COMMIT. It creates no persistent public tables.
6. In a new SQL Editor query run `supabase/verification/verify_finance_business_process_import.sql`. Expect 79 imported questions; 79 active on first run; 79 detailed; 79 Business Process domain elements; 79 pending POPIT review; and 79 unique business processes. Historical retired Finance questions remain in the database.
7. In **Admin → Question Bank**, check Finance & Accounting, active status: see 79 questions with labels **Business Process**. Don't restore the old Finance questions or they'll reappear in future assessments.
8. In a disposable client account, assign Finance & Accounting only, begin a **new** Business Assessment, and confirm its Finance questions and classification cards. Finish and submit a test assessment; confirm administrator release and Gmail notifications still work.
9. Redeploy the frontend on **Vercel** to show the Business Process field/analytics label. **No Supabase Edge Function or Apps Script redeploy** is required.

## Verification & idempotency

The migration protects unrelated ID collisions, checks classifications and category mappings, verifies 79 imported records before retiring old questions, and never changes assessment, report, or notification tables. An error rolls back the entire transaction. Rerunning it preserves administrator edits and deliberate retirements of imported questions; it does not create duplicates. It does not magically restore original old-active question flags if you wish to undo the import later; a backed-up list/restore plan is needed.

**Important for historical analytics:** Older assessments can still refer to retired Finance questions because their question snapshots are preserved. Cross-organization comparisons should display source-version/coverage caveats when the questionnaire differs.

If you have **not** applied the GPT Work patch, the SQL itself still works after the classification migrations. But the React UI rename patch is built against the newer admin Question Bank source. If `git apply --check` fails, stop—don't force the patch; use the exact latest ZIP to rebase it.
