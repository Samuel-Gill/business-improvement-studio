# TSG Studio — Gmail + Google Apps Script email notifications (demo)

## What you are installing

This update sends **three branded HTML notifications** through the Gmail account that owns your Google Apps Script project:

1. **Client receipt:** After Supabase accepts a client assessment. It confirms receipt and says TSG **aims to complete the initial review within five business days**.
2. **Administrator alert:** On the same submission, a separate email to the configured TSG administrator inbox.
3. **Findings ready:** After an administrator clicks **Mark ready for review**, a client email invites the recipient to **sign in and open My Findings**.

No PDF, JSON export, answers, attachment, or direct report-download URL is sent by email. Reports remain in **private Supabase storage** and the existing client login, review-release, and account-active checks continue to control access. An email failure **never reverses a submission or approved report**.

Google's free consumer Apps Script quota is currently **100 email recipients per 24-hour period**, subject to change. A typical submission + findings release uses **3 recipient sends** (2 at submission, 1 at release). This is a small-scale demo solution, not a guaranteed transactional email platform. Google Apps Script may require authorization and may limit public web-app deployment on some managed accounts.

## 1. Apply the patch

From the **current project root** (already containing the Admin Client Management patch):

```bash
git apply --check Business_Improvement_Studio_Gmail_Notifications.patch
git apply Business_Improvement_Studio_Gmail_Notifications.patch
npm run typecheck
npm run build
```

If `git apply --check` fails, **stop and share the error**; do not force-apply or reset your local changes. Back up source and the Supabase database first.

## 2. Run the new SQL migration once

Open `supabase/migrations/20261018000000_assessment_email_notifications.sql`. Paste the **complete file** into **Supabase → SQL Editor → New query → Run**.

It creates `assessment_notifications`, a restricted outbox claim function, and an assessment transition trigger. The trigger queues events on **new submissions** and **new findings releases**; it **does not email historical assessments** merely by running the migration. Existing clients, reports and answers are not deleted. Don't rerun old migrations.

The SQL migration only records pending notification events. Emails are sent after the authenticated app calls the dispatcher; the SQL trigger never sends network requests by itself.

## 3. Create and configure Google Apps Script

1. Sign in to <https://script.google.com/> with **the Gmail account you want to send from**. A verified custom domain is not needed.
2. Create a **New project**. Name it **TSG Studio Notifications**.
3. Open `google-apps-script/Code.gs` from this patch. Replace the default Apps Script editor contents with the complete file and **Save**.
4. In **Project Settings → Script properties**, create these properties:

   | Script property | Value |
   |---|---|
   | `TSG_SHARED_TOKEN` | Generate using `openssl rand -hex 32` in Terminal. Keep it private. |
   | `TSG_ADMIN_EMAIL` | Your administrator email address. |
   | `TSG_APP_LOGIN_URL` | A reachable **HTTPS** URL ending in `/login`, e.g. `https://your-studio.vercel.app/login`. |

   **Important:** `localhost` links will not work for clients reading an email on a different device. The login URL should point to the deployed demo frontend. It is not a report link.

5. Select **verifyMailPermission** from the function dropdown and click **Run**. Approve Google authorization for this personal project. It checks remaining Gmail quota; it does not send an email.
6. Click **Deploy → New deployment → Type: Web app**.
7. Select **Execute as: Me** and **Who has access: Anyone**. Deploy and copy the full URL ending in `/exec`. Do **not** use the editor's `/dev` URL.
8. Keep the Web App URL and shared token private. The endpoint is anonymously reachable so its long random token is essential; it must be called **only from Supabase Edge Functions**, never from browser JavaScript. Gmail is the actual sender; the display name in the message is **Transcend Solution Group**.

If you change `Code.gs`, deploy a **new version** via **Manage deployments → Edit → New version**. Merely saving the editor does not update the deployed `/exec` version.

## 4. Set Supabase Edge Function Secrets

Open **Supabase → Edge Functions → Secrets**, and set:

| Secret | Value |
|---|---|
| `GOOGLE_APPS_SCRIPT_URL` | Your copied `https://script.google.com/macros/s/.../exec` deployment URL |
| `GOOGLE_APPS_SCRIPT_SECRET` | **Exactly** the same random value as `TSG_SHARED_TOKEN` |
| `ADMIN_REPORT_EMAIL` | The same admin mailbox used in the Apps Script property |
| `APP_ORIGIN` | Frontend **origin only**, e.g. `https://your-studio.vercel.app` or `http://localhost:5173` |

The normal Supabase-managed `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are also required by the functions. Leave these server-side. **Do not** put secret values in `.env.local` with a `VITE_` prefix, Git, public HTML, or the frontend bundle. Do not paste secrets into support chats.

The old `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are **not used in this new cloud notification workflow**. You may leave them unused during the migration; don't remove or change other unrelated email-provider settings unless you know they're no longer needed.

## 5. Deploy both relevant Supabase Edge Functions

From the project root, with the Supabase CLI authenticated and linked to the correct project:

```bash
npx supabase functions deploy send-assessment-report --no-verify-jwt
npx supabase functions deploy dispatch-assessment-notifications --no-verify-jwt
```

Both functions validate caller Supabase JWTs **inside the function**. `--no-verify-jwt` skips only the legacy Edge gateway verifier and must not be interpreted as public access. **Do not deploy the functions before the SQL migration.**

The updated `send-assessment-report` **stores the PDF privately** (despite its original function name). The new dispatcher separately delivers notifications and records each accepted/failed event.

## 6. Test with disposable accounts

1. In the administrator workspace, create/use a test client who has a real inbox. Both accounts should be **Active**.
2. Start and submit a new test assessment as the client. Confirm the client receives **Assessment received**, and admin receives **New assessment submitted**. Check **Spam/Promotions** if needed.
3. In **Admin → Assessment overview**, refresh. Look for **Client email: sent** and **Admin alert: sent** next to the submission. On errors, use **Retry submission emails** (sends only unsent events).
4. Review the assessment and click **Mark ready for review**. Client receives **Your findings are ready**. The email's button goes to the application's login page, not a file.
5. Log in as client, open **My Findings**, and download the released PDF. Log out and verify the email does not provide unauthenticated report access.
6. Deactivate the test client and verify its new report access is denied. Existing emails cannot be revoked, but they contain no file links.

A failure in Apps Script or quota limits **does not undo** the Supabase submission or consultant approval. The admin can retry failed notifications from the assessment overview. Database status **sent** means the gateway accepted the send; it does not prove the message landed in the Inbox.

## Troubleshooting

- **Gateway not configured:** Review all three Apps Script Script Properties; the login URL must be HTTPS.
- **Unauthorized:** `GOOGLE_APPS_SCRIPT_SECRET` must exactly match `TSG_SHARED_TOKEN`.
- **Function not found:** Deploy `dispatch-assessment-notifications` and verify the Supabase project link.
- **Not accepted / unexpected response:** Use an Apps Script **Web App `/exec` URL**, deploy **as Me**, access **Anyone**, and check **Apps Script → Executions**. Google may have displayed an authorization prompt to approve `MailApp`.
- **No email after save:** Confirm that the **notification SQL migration ran** and both functions were redeployed. New assessment events are queued only after a real `draft → submitted` transition.
- **Quota exceeded:** Google limits personal-account sends. Wait for quota renewal or use a different approved transactional provider. Check Apps Script `verifyMailPermission` for remaining recipients.
- **Login button doesn't work for the recipient:** Change `TSG_APP_LOGIN_URL` to a publicly reachable HTTPS address, then deploy a new Apps Script version if code also changed. Script-property-only changes don't require a new version.
- **Client notification failed:** The code addresses the signed-in user's **Supabase Auth email**. Confirm that email receives mail; do not try to override it through assessment form answers.
- **Findings notification failed:** Ensure a private PDF report was saved for the assessment before release, and the client is Active.

### Security and reliability limitations

- A long random shared token protects the publicly deployed Apps Script endpoint, but it is a **demo-grade shared-secret integration**, not full provider authentication or enterprise-grade abuse protection.
- Events are uniquely recorded and the Apps Script gateway uses a persistent sent-event marker to reduce duplicate deliveries. A rare failure between Gmail accepting a send and saving that marker can still cause duplicate mail on retry.
- The email job is triggered by the application after the database commits; it is **not a background scheduler**. If the browser closes at the wrong moment, a queued event may remain pending until the admin retries. For production, add a scheduled service-role worker and more extensive observability, a custom sending domain, and a supported transactional email provider.
- Consumer Gmail sending quotas, sender policies, and spam filters may apply. No automatic guarantee of email receipt or five-business-day delivery SLA is implied.
- The submitted report is never attached and no signed storage URL is shared in notifications.
