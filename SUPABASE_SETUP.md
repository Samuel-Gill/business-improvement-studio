# TSG Business Improvement Studio — Supabase setup

This guide assumes you have **never used Supabase**. Nothing is deployed automatically by applying the patch. Allow approximately 30–60 minutes for initial setup and additional time to verify DNS on Resend.

## What is included

- Supabase email/password authentication, with a `client` role by default and `admin` privileges granted only through a trusted SQL operation.
- A PostgreSQL database containing per-account assessments, submitted assessment snapshots, profiles, published questions, reports and delivery tracking.
- Row Level Security: clients see only their own assessments and report files; administrators see all. Data is not secured merely by hiding buttons.
- A centrally editable question bank seeded with **all 75 current questions** (including scoring metadata and conditional rules). Administrators can edit and *retire/restore* questions, but existing submissions preserve their original question snapshot. Retired questions are not hard-deleted.
- A private PDF storage bucket, with administrator report emails containing PDF + JSON sent via Resend.
- The original local-only mode when **neither Supabase Vite variable is set**. In that mode the current two locally configured demo accounts, browser IndexedDB, and local question overrides continue as before.

## 0. Before doing anything

1. Commit or back up your current working version.
2. Apply the new patch with `git apply --check ...` then `git apply ...`.
3. Run `npm install` (new dependency: `@supabase/supabase-js`).
4. Keep your `.env.local` file private. Never commit API secrets, passwords, the Resend key or a Supabase service-role key.
5. For initial verification use **test-only company and customer data**, not confidential real client records.

## 1. Create the Supabase project

1. Visit https://supabase.com/dashboard, sign up or log in, and select **New project**.
2. Choose an organization, project name such as `tsg-business-improvement`, a region close to your users, and a strong database password. Save that password in your password manager.
3. Wait until project provisioning completes.
4. Open **Project Settings → API Keys** (names may change as the dashboard evolves). Copy the **project URL** and the **publishable** key (or legacy **anon/public** key). These two values are designed for frontend use **only with RLS enabled**.
5. **Never** put the service-role or secret key into `VITE_*`, `src/config/`, a React component or your repository.

## 2. Create the database and seed all 75 questions

1. In Supabase open **SQL Editor → New query**.
2. Open `supabase/migrations/20261013000000_initial.sql` in a code editor, copy the entire contents, paste them into the SQL Editor, and run the query **once**.
3. Confirm under **Table Editor** that `question_bank` has **75 rows** with `active = true` and that the following tables exist:

   - `profiles`
   - `assessments`
   - `question_bank`
   - `reports`
   - `report_deliveries`

4. Under **Storage**, ensure a **private** bucket named `assessment-reports` exists.
5. If you later use Supabase CLI migrations instead of the SQL Editor, do not reapply a conflicting initial schema to the same project. Treat the migration in Git as the source of truth.

**Important:** The seed uses `ON CONFLICT DO NOTHING`, so replaying question inserts alone will not overwrite administrator edits. Historical assessment snapshots are stored in the assessment record.

## 3. Create administrator and client logins

1. In Supabase go to **Authentication → Users → Add user** and create your administrator user with an email and a strong password. You can use `samuelgillofficework@gmail.com` for this login if you want.
2. Create at least two test client users with separate email addresses and different passwords. Supabase will generate a `profiles` row for each automatically.
3. All new users are assigned role `client`. To make **only your intended account** an administrator, open **SQL Editor** and run:

```sql
update public.profiles
set role = 'admin'
where email = 'samuelgillofficework@gmail.com';
```

4. Check it took effect:

```sql
select email, role from public.profiles order by created_at;
```

5. For this invitation-only release, turn off open public user registration in **Authentication settings** if it is enabled. New client accounts can be created in the Supabase dashboard; the app's admin directory is read-only in this phase. Keep passwords private; do not place them in the frontend auth config.
6. If you require a user to change an initial password, use Supabase's password-reset or invitation flow and configure its authentication email service before sending customer invitations.

**Security:** A user cannot grant themselves the `admin` role through the React UI or a normal Supabase API request. Only trusted database administration can change that role.

## 4. Connect your React app

Create `.env.local` in the project root (it is excluded by `.gitignore`):

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Do **not** set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. Restart Vite after adding/changing variables:

```bash
npm install
npm run dev
```

Open the login screen. In cloud mode log in with a **Supabase email and password**, not the `admin`/`client` demonstration usernames. A client should see **My assessments**; an administrator should additionally see **Admin dashboard**, **Clients**, and **Question bank**.

The app reads the 75 published questions from Supabase, then saves new drafts and submissions under the authenticated Supabase user ID. The question editor changes future assessment snapshots only.

## 5. Set up Resend to send reports to the admin only

1. Visit https://resend.com, create an account, and verify a sending domain under **Domains**. Follow its DNS instructions. For temporary tests, Resend's testing sender may have recipient restrictions; a verified domain is recommended before client use.
2. Create an API key in Resend and copy it somewhere safe.
3. Pick an approved sender on your verified domain, e.g. `TSG Reports <reports@your-domain.com>`.
4. The recipient is **only** `samuelgillofficework@gmail.com` initially; to change it later update the `ADMIN_REPORT_EMAIL` Edge Function secret.
5. Your user's email is **included as assessment contact information** but is not automatically emailed a report.

## 6. Deploy the report Edge Function

The `send-assessment-report` Supabase Edge Function checks the current Supabase user token, verifies their submitted assessment is visible to them under RLS, stores its PDF privately, and emails the configured administrator a PDF **and** the assessment's JSON snapshot.

Install/use the Supabase CLI (the commands below use `npx` to avoid a global install):

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

In the Supabase dashboard **Edge Functions → Secrets**, set:

```dotenv
RESEND_API_KEY=re_your_secret_key
RESEND_FROM_EMAIL=TSG Reports <reports@your-domain.com>
ADMIN_REPORT_EMAIL=samuelgillofficework@gmail.com
APP_ORIGIN=http://localhost:5173
```

For production change `APP_ORIGIN` to your actual website origin (for example `https://studio.yourdomain.com`, no trailing slash). Only one browser origin is accepted per deployment in this initial implementation. **Supabase provides** `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions; these must stay server-side.

Deploy:

```bash
npx supabase functions deploy send-assessment-report --no-verify-jwt
```

`--no-verify-jwt` only turns off the gateway's legacy JWT verification; **the function explicitly verifies every provided bearer token** using Supabase Auth before accessing data. Do not remove the function's authorization logic. Resend API keys and service-role credentials exist only in Edge Function secrets.

When a user completes a non-example assessment, the frontend generates the PDF, calls this authenticated function, and stores the report in the private bucket. A failed email does **not** delete the saved assessment. The results page provides a retry action. Do not repeatedly click retry when the provider's acceptance is uncertain.

**Note:** The PDF is generated from self-reported browser data. It is not an independent audit. The backend verifies the *record ownership* and submission state, but this version does not independently recalculate the PDF or prove the client-generated PDF matches every answer. That is a future hardening task.

## 7. Test the security model before real customer use

Use separate browsers (or private windows) for **Admin**, **Client A**, and **Client B**.

1. **Client A**: sign in; create and finish a Quick Assessment; download its PDF; sign out.
2. **Client B**: sign in; confirm Client A's assessment is absent. Directly opening `/results/CLIENT_A_ASSESSMENT_ID` must show no accessible result. Client B must not see Admin dashboard, Client directory or Question bank.
3. **Admin**: sign in; confirm both clients' records appear in Admin dashboard; open the full results and the stored report if email delivery succeeded; view the Client directory.
4. **Admin**: edit one question in Question bank; begin a new assessment; verify the edited wording appears. Confirm an older assessment still shows its original snapshot. Try retiring and restoring an unused question.
5. Confirm the configured admin mailbox receives the email **with a PDF and JSON attachment** and that clients are not emailed by this function.
6. Test logout and login as another account **in the same browser**. No previous user's cloud assessments should appear in the new session.
7. Deliberately disconnect the network in cloud mode: authentication/database operations should fail securely and show a warning; they must **not silently switch** to unprotected local data.
8. Test the app at mobile widths, and run `npm run typecheck`, `npm test`, and `npm run build`.

For database-level security verification, add automated allow/deny RLS tests before broader production rollout. A frontend route check by itself is not proof of RLS correctness.

## 8. Preserve the old offline/local mode

When you want to use the application **without any Supabase backend**, remove or comment out **both** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env.local`, then restart Vite (and rebuild any deployed app). The original demonstration login credentials in `src/config/authConfig.ts`, browser-local assessments and local question overrides will be used.

**Important:** Local mode has no true data confidentiality or user isolation. Anyone with frontend access can inspect the bundled demonstration passwords. Use it only for demonstrations and synthetic data.

If Supabase is configured but goes down, the application **does not** downgrade to browser-only authentication. This prevents an outage from accidentally exposing confidential cloud data. Draft answers cannot be confirmed saved during a cloud outage; wait and retry before leaving the form.

Existing assessments that were saved previously in IndexedDB are **not automatically migrated** into the cloud because they have no trustworthy user ownership metadata. You can retain the old local mode for those records or plan an explicit administrator-approved migration later.

## 9. Deployment notes and limitations

- Set the two `VITE_SUPABASE_*` values in your hosting provider's frontend environment variables; redeploy. Only these **public** credentials belong in frontend variables.
- Do not deploy the old `/api/send-report` endpoint expecting it to secure cloud submissions. Backend mode uses the Supabase Edge Function instead. If you keep the old Vercel endpoint enabled in production, restrict or remove it separately; it is independent of the new RLS model.
- Do not use the free Vercel Hobby plan for a commercial client application unless your use complies with Vercel's terms. Free Supabase projects have usage limits and may pause after inactivity. Plan for backups and a paid tier before handling valuable business data.
- The current admin directory **lists clients but does not invite, deactivate, or delete accounts**. Create/manage users in the Supabase dashboard for now.
- The question editor allows editing wording, description, weights, required status and Quick/Detailed inclusion, plus soft retirement/restoration. Advanced schema/conditional rule editing and adding brand-new question IDs remain database/source maintenance tasks.
- There is no automated email resend queue; the user can retry from Results after failure. Confirmation from Resend indicates provider acceptance, not guaranteed inbox delivery.
- Admin email goes to only `ADMIN_REPORT_EMAIL`. Client email addresses in the database are never used as automatic report recipients.

## 10. Quick local command reference

```bash
# Check/apply the supplied patch (run at repo root)
git apply --check Business_Improvement_Studio_Supabase_Backend.patch
git apply Business_Improvement_Studio_Supabase_Backend.patch

# Install the new dependency and update the local npm lockfile
npm install

# After creating .env.local and running the Supabase SQL migration
npm run typecheck
npm test
npm run build
npm run dev
```

Troubleshooting: **login works but nothing loads** usually means you missed the SQL migration, have the wrong project URL/anon key, or the question seed didn't run. **Email fails but results are saved** usually means the function isn't deployed, CORS `APP_ORIGIN` differs from your browser origin, or Resend hasn't verified the sender domain. **Client sees admin links but cannot use them** means account-role configuration may be incorrect; check `profiles.role` using SQL Editor rather than trusting the browser badge.
