# TSG — Send findings-ready email on administrator release

This patch is for the TSG version with the Google Apps Script notification integration and the later **Gmail 503 / Admin Inbox Layout** fix. It is incremental; do not reapply older feature patches.

## Why the notification was pending

`client_findings_ready: pending / attempts 0` means the email event was queued but the dispatcher did not reserve it for a send. The previous dispatcher refused to send the notification if `public.reports` had no stored PDF row. That requirement is unnecessary: after administrator approval, clients can review findings and generate/download their own assessment PDF; **no PDF or direct download link goes in the Gmail notification**. A report-storage failure must not prevent a findings-ready notification.

The patch removes this storage dependency and dispatches the notification immediately after the administrator's release request completes successfully, before the dashboard refresh. This is an automatic attempt by the administrator's open browser, not a separate background queue worker. If the network or Gmail gateway fails, the assessment remains released, and the administrator can use **Retry findings email**.

## Apply

In the project folder:

```bash
git apply --check Business_Improvement_Studio_Findings_Ready_Auto_Email_Fix.patch
git apply Business_Improvement_Studio_Findings_Ready_Auto_Email_Fix.patch
npm run typecheck
npm run build
```

## Deploy the updated Supabase Edge Function

```bash
npx supabase functions deploy dispatch-assessment-notifications --no-verify-jwt
```

Your application is deployed to Vercel. Commit/push the frontend change and redeploy it as you normally do, or redeploy from Vercel. No new SQL migration or Apps Script code changes are required.

## Test without creating a new assessment

1. Sign in as administrator, locate the assessment already **Ready for review** and click **Retry findings email**. The existing event can be sent; no need to withdraw/re-release it.
2. Click **Refresh status**. The `Findings email` indicator should show **sent** if the gateway accepted it. Check the client inbox and Spam as well.
3. To test the automatic path with a disposable assessment, submit it as a client, then click **Mark ready for review** in the admin dashboard. It should attempt to email the client immediately; refresh the notification statuses.
4. Verify the client cannot open findings before release; after release they should access **My findings**. A client's ability to revisit their own submitted answers or submission status is separate from access to consultant findings.
5. If `admin_submission` remains **pending**, click **Retry submission emails**. That event is separate from the findings-ready email. If it stays pending with 0 attempts, share the Edge Function result and logs (no secrets).

Read-only diagnostic SQL in Supabase SQL Editor:

```sql
SELECT kind, status, attempts, last_error, sent_at
FROM public.assessment_notifications
WHERE assessment_id = 'ca772f9a-513c-482e-b55a-e73883918b22'::uuid
ORDER BY kind;
```

**Security:** Never put Gmail gateway tokens in Vite/Vercel public environment variables. No reports, attachments or report download URLs are emailed. Client access to findings and PDF downloads remains subject to existing Supabase review-status and account-status protections. Previously released reports, saved drafts, and existing email delivery events are untouched.
