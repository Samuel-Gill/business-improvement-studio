# TSG — Admin inbox loading, email diagnostics, and assessment-card layout fix

This patch is intended for the TSG source with **Gmail Notifications**, **Admin Client Management**, and the earlier guided assessment patches already installed. It adds no new SQL migration and does not modify stored assessments or release permissions.

## Install

From the project folder, save a backup of local code, then run:

```bash
git apply --check Business_Improvement_Studio_Gmail_503_Admin_Inbox_Layout_Fix.patch
git apply Business_Improvement_Studio_Gmail_503_Admin_Inbox_Layout_Fix.patch
npm run typecheck
npm test
npm run build
npm run dev
```

If `git apply --check` fails, stop and share its error; do not force-apply the patch.

## Deploy the notification function

Because the Edge Function has changed, deploy it after the patch:

```bash
npx supabase functions deploy dispatch-assessment-notifications --no-verify-jwt
```

**No SQL migration or Google Apps Script code change is needed.** If you already ran the Gmail notification migration, do not rerun it.

## Important: HTTP 503 is a server configuration response

The previous dispatcher explicitly returned HTTP 503 when one of these values was unset or invalid:

- `GOOGLE_APPS_SCRIPT_URL`: the actual Apps Script **Web App `/exec` URL**, not `/dev` or the editor URL.
- `GOOGLE_APPS_SCRIPT_SECRET`: the exact `TSG_SHARED_TOKEN` Script Property; at least 48 characters (for example, 64 hex characters from `openssl rand -hex 32`).
- `ADMIN_REPORT_EMAIL`: the administrator's destination inbox.
- The standard `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` values used by Supabase Edge Functions.

Open **Supabase → Edge Functions → Secrets** and verify the names and values. Do not paste secret values into a chat or frontend environment variable. The new dispatcher tells a signed-in, authorized requester **which secret name** needs attention, without revealing its value. For service-level problems, consult **Supabase → Edge Functions → dispatch-assessment-notifications → Logs**.

Also check `APP_ORIGIN=http://localhost:5173` with **no trailing slash** for local development. The patched dispatcher normalizes configured origins, including accidental trailing slashes. Localhost itself does **not** prevent a server-side Gmail send, but a login button in a client's email needs a **public HTTPS login URL**, configured as `TSG_APP_LOGIN_URL` in Google Apps Script Project Settings → Script properties.

In Apps Script, confirm the web app is deployed **Execute as: Me / Who has access: Anyone**, run `verifyMailPermission` once and approve Gmail authorization, and inspect **Executions** for delivery failures. Google Apps Script may return permission or quota errors independently of Supabase.

## Re-test without resubmitting assessments

1. Hard-refresh as an administrator. The assessment overview should now load even if several clients have organization profiles; the personal profile lookup is scoped to the signed-in account.
2. Verify assessment cards show a readable organization header, a separate notification-status row, and wrapping action buttons.
3. Under **Admin → Assessment overview**, click **Refresh status** if needed. Pending/failed notifications should remain available for retry.
4. Click **Retry submission emails** for an existing completed test assessment; do not create another assessment just to test mail.
5. If an email attempt fails, read the **on-screen** message. HTTP 503 should now include the actual Supabase response detail (such as the missing secret name). Do not share token values.
6. Check Supabase notification rows using the SQL Editor if necessary:

```sql
SELECT kind,status,attempts,last_error,updated_at
FROM public.assessment_notifications
ORDER BY updated_at DESC LIMIT 20;
```

**Security:** Email delivery failure never changes submitted records back into drafts or withdraws released findings. No PDFs or report URLs are sent by Gmail. Existing notifications retain their database state; this update is diagnostic, UI and query scoping only.
