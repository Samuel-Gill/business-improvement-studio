# TSG Studio — Permanently delete an Initial Consultation

This **administrator-only** enhancement removes a selected initial consultation **and all of its imported questions, client answers, internal consultant remarks, scores, and audit events**. It does not touch assessments, Question Bank entries, client profiles, PDF reports, notification rows, or other clients' consultations.

## Requirements and compatibility

- Apply on the existing project that already includes **Initial Consultations** from GPT Work (`20261022000000_consultations_and_maturity_insights.sql`). It works with the later Finance, Master Data and Question Bank filter patches because those do not change these consultation files.
- Keep a backup or database restore point before migration or using permanent deletion. Deletion **cannot be undone** without recovering from a backup.
- Original Excel workbooks are not kept in Supabase Storage by the existing import feature, so there is no spreadsheet file to delete.

## Apply code changes

From the Git project root (where `package.json` is located):

```bash
git status --short
git apply --check TSG_Studio_Initial_Consultation_Permanent_Delete.patch
git apply TSG_Studio_Initial_Consultation_Permanent_Delete.patch
npm ci
npm run typecheck
npm test
npm run build
```

If `git apply --check` fails, **stop**. Do not force the patch; supply your latest ZIP so that it can be rebased. Save uncommitted changes first.

## Supabase migration

In **Supabase Dashboard → SQL Editor**, run the patch's new file:

`supabase/migrations/20261025000000_delete_initial_consultation.sql`

The SQL migration creates one `SECURITY DEFINER` RPC, `public.delete_initial_consultation(uuid,integer)`, granted to authenticated users but enforcing active administrator status inside the function. It does **not** delete existing data when installed. It uses a transaction and row lock to delete one consultation, its audit events, and its items, then the consultation parent, when the admin confirms deletion.

**Do not run the migration twice** if it has already been deployed. `CREATE OR REPLACE FUNCTION` permits a safe redeployment if necessary, but repeated runs are not needed.

No Edge Function, Storage bucket, Google Apps Script, or environment-secret changes are required.

## Deploy and use

1. Deploy the updated React frontend to Vercel after the SQL succeeds.
2. Log in to **Admin → Initial Consultations**.
3. Open the specific consultation to delete.
4. Save or discard any unsaved review changes.
5. At the bottom, open **Delete consultation…**. Verify the displayed title, username and number of imported questions.
6. Type `DELETE` (uppercase) and click **Permanently delete consultation**.
7. You are returned to the Initial Consultations list, where the consultation is absent.
8. Use **Import Consultation** to select the **same client username** and the **same Excel file**. The new import should create a **new** consultation because the old duplicate detection record has been removed.

## Recommended tests

- Import a disposable consultation for a test username and add a remark and a score.
- Delete it, and confirm it disappears from the admin list and that import of the same workbook/date creates a new consultation rather than reopening the old one.
- Import the same workbook for a second test username and confirm deleting the first client's consultation **does not** affect the second.
- Verify the deletion UI cannot be accessed as a client. A client must also be blocked from invoking the RPC directly.
- Open an old submitted assessment and a PDF report to confirm they still work; other consultation records must remain intact.
- Verify all existing email notifications continue to work in their usual workflow.
- If someone changes a consultation while the delete screen is open, the server rejects the outdated revision; reload before retrying.

## Database verification for one deleted consultation

Before deleting, copy the consultation UUID from the page URL (`/admin/consultations/<UUID>`). After deletion, replace the UUID below and run this **read-only** SQL:

```sql
WITH deleted AS (SELECT 'REPLACE_WITH_CONSULTATION_UUID'::uuid AS id)
SELECT
  (SELECT count(*) FROM public.initial_consultations WHERE id=deleted.id) AS consultation_rows,
  (SELECT count(*) FROM public.initial_consultation_items WHERE consultation_id=deleted.id) AS question_answer_rows,
  (SELECT count(*) FROM public.initial_consultation_audit WHERE consultation_id=deleted.id) AS audit_rows
FROM deleted;
```

Expected: **0, 0, 0**. Do not use a `DELETE` statement from the SQL Editor manually.

## Recovery and rollback

A deleted consultation cannot be recovered through the application. Only a suitable database backup or point-in-time recovery can restore it. Re-importing the Excel restores the original questions and answers, **not** previously saved consultant remarks, scores or review history. Reverting the frontend alone simply hides the delete button; it does not undo any deletion.
