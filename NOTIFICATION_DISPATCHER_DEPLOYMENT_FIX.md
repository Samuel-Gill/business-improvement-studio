# TSG Findings-Ready Email — Verify the actual Supabase deployment

## Root cause found in the uploaded ZIP

The uploaded project's `supabase/functions/dispatch-assessment-notifications/index.ts`
**does not contain** the error `The report PDF has not yet been saved` and explicitly
sends `client_findings_ready` without consulting the `reports` table. The live
warning therefore strongly indicates an **older Edge Function deployment** or a
request routed to a different Supabase project. Updating Vercel only changes the
React frontend, **not** the hosted Supabase function.

This patch adds a harmless, read-only version check to the Edge Function and
more useful error text in the frontend. It does not change SQL, authorization,
report-release rules, existing notification records, or the Gmail script.

## Install

1. Back up or commit your current project changes.
2. From the project root, apply the patch normally:
   ```sh
   git apply --check Business_Improvement_Studio_Findings_Email_Deployment_Verification_Fix.patch
   git apply Business_Improvement_Studio_Findings_Email_Deployment_Verification_Fix.patch
   npm run typecheck
   npm run build
   ```
3. Verify which Supabase project your site uses. Your browser Network panel
   showed `https://pptuzwwrfylohxhanlst.supabase.co` — the project ref is the
   hostname component `pptuzwwrfylohxhanlst`. If this is still the correct
   project, **deploy this exact function** (run from the project root):
   ```sh
   npx supabase login
   npx supabase functions deploy dispatch-assessment-notifications \
     --project-ref pptuzwwrfylohxhanlst --no-verify-jwt
   ```
   The function explicitly authenticates users and enforces permissions inside
   its handler. The CLI flag disables only the gateway's JWT check; it does not
   remove those handler checks.
4. Confirm the LIVE version (no secret or JWT needed):
   ```sh
   node scripts/check-dispatcher-deployment.mjs https://pptuzwwrfylohxhanlst.supabase.co
   ```
   Expected: `Verified deployed dispatcher: 2026-10-17-findings-no-pdf-v2`
   and `Findings-ready notifications do not require a stored PDF.`
   If you receive HTTP 405, another version, or no version, the hosting project
   still has a stale dispatcher. Check the deploy output and target project.
5. Redeploy the React frontend to Vercel to show improved error messages. **The
   Edge Function deployment in step 3 is the necessary fix for sending email.**
6. Admin workspace > Assessment records > the already released assessment >
   **Retry findings email**. Click **Refresh status** and confirm the outbox
   entry changed from `pending` to `sent`. Check the client inbox and Spam.
   Retry **submission emails** separately to send a still-pending admin alert.

The version probe is read-only. Do not delete the assessment, alter notification
status rows manually, rerun migrations, or re-release the report.

## If a correctly versioned dispatcher still does not send

In Supabase > Edge Functions > `dispatch-assessment-notifications` > Invocations
and Logs, inspect the POST response for the failed retry. Then run this SQL in
Supabase SQL Editor to inspect only the status of recent notification events:

```sql
select kind, status, attempts, last_error, updated_at
from public.assessment_notifications
order by updated_at desc limit 20;
```

- `pending` + `attempts = 0`: function did not reach the claim/send step.
- `processing`: claim made; may need to wait for timeout before retry.
- `failed`: see the `last_error` and Google Apps Script Executions.
- `sent`: the Gmail gateway accepted the message; verify inbox delivery.

Do not share passwords, API keys, token values, or client report contents.
