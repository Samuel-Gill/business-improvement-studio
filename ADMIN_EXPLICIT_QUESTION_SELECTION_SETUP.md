# Admin-selected assessment questions — deployment and checks

This patch adds an **optional exact-question selection mode** to both existing assignment paths:

* **Admin Workspace → Clients → Assessment configuration** for standalone client accounts. Select a domain, set its question count, choose **Choose exact questions**, search/filter the list, select exactly the number configured, and save. **Use automatic selection** restores the previous evenly-spaced selection algorithm. Selections are persisted as `client_assessment_scopes.question_ids` (JSON object keyed by domain). `question_limits` still stores the optional count. The configuration applies **only to newly created drafts**.
* **Admin Workspace → Company teams → Company assessment cycles → Assign a department assessment**. Select a domain, responsible account and question count; choose exact questions if needed. The server freezes the selected question definitions in the assigned section. Existing assigned sections, team submissions and consolidated reports are not rewritten.

Both screens show question ID, question text and process grouping. The picker has search, process filtering, a count indicator, and conditional-question guidance. A manual set must match the chosen count and contain valid active detailed-assessment questions. If a conditional question is selected, include its prerequisite question(s). The server enforces all these constraints; this is not just a UI check. The automatic count-only workflow remains the default.

## Deployment order

1. Take a Supabase backup and deploy this migration **before** the frontend:

   `supabase/migrations/20261113000000_admin_selected_assessment_questions.sql`

   It requires the existing question-count migration (`20261108000000_client_assessment_question_limits.sql`) and the organization/team assessment migration (`20261111000000_company_team_assessments.sql`). The global-intelligence migration (`20261112000000_...`) may remain in migration history even if its UI/function were reverted. The new migration is additive and forward-only. Do not delete or rewrite any historical migration.
2. Run `supabase/verification/verify_admin_selected_assessment_questions.sql` in Supabase SQL Editor (read-only).
3. Apply this Git patch to the corresponding application version. Execute:

   ```bash
   git apply --check admin-select-exact-assessment-questions.patch
   git apply admin-select-exact-assessment-questions.patch
   npm run typecheck
   npm run test
   npm run build
   node scripts/verify-admin-selected-questions.mjs
   node scripts/verify-company-team-assessments.mjs
   ```
4. Deploy the frontend to Vercel. **No Edge Function deployment is required.** The change uses the existing Supabase client and a new restricted database RPC.

## Test checklist

* Standalone: configure HR for 3 specific questions, save, reopen configuration, and create a new assessment as that client. Confirm the exact three question IDs are present; verify an older saved draft retains its original questions.
* Company/team: assign a new HR section to a contributor using 3 specific questions. Confirm the contributor sees the frozen three-question list, submits that section, and the Company Administrator still submits **one** consolidated report.
* Change an admin's configured count after starting a draft. Confirm the existing draft/section is not modified. The new configuration affects only future snapshots.
* Test search and process filters, selected count, rejected incomplete selections, and a conditional question missing its prerequisite.
* Test another company and an ordinary client account cannot modify the scope or assign questions using the new RPC.
* Switch back to automatic selection and verify that the existing count-based behavior is unchanged.

## Privacy, migrations, and rollback

`question_ids` contains only question-bank IDs, never client answers or personal data. It is protected by the existing admin-only write policy and validated by the database. The company-team RPC requires an active TSG administrator. Current question text is frozen when the new assessment/section is created.

To disable this feature for a client: open their configuration, select **Use automatic selection**, and save. To undo this patch in Git, revert the dedicated commit; do not reverse already-applied migrations. If you later remove the feature fully, add a forward-only migration *after verifying no consumers require it*. Leaving the new `question_ids` column and RPC dormant is the safe rollback option. Existing stored question selections, drafts, and reports are never deleted by this patch.

If an administrator archives a previously selected question, creating a **new** assessment will fail clearly until that client's manual selection is updated. This is intentional; silently replacing a manually specified question would undermine the assignment.
