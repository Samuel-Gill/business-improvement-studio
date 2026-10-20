# TSG Studio — Administrator-Created Client Usernames

This update is based on the current TSG client-management project plus the Organization Profile (split contact fields and EIN) and notification-deployment fixes. It is **additive**: it preserves existing email-based client and administrator logins, Supabase account IDs, client scopes, submitted assessments, report-release restrictions, and Gmail delivery.

## What changes

- **Admin → Clients → Add client:** First name, Last name, unique Username (e.g., `TSG01`), and temporary password (12+ characters). No login-email field.
- **Login:** New clients sign in with username + password; legacy clients/admins keep signing in with their existing email + password. Demo/local-only logins are unchanged.
- **Admin list:** Shows username, and shows the client notification email saved in Organization Profile when available. Filter/search includes username.
- **Username uniqueness:** The server checks and the database enforces a case-insensitive unique username. Attempting `tsg01` after creating `TSG01` produces a **Username TSG01 already exists** error.
- **Gmail notifications:** For username-created accounts, submission and findings-ready emails use **Contact email** from Organization Profile. Existing real-email logins still use their original Supabase Auth email. Administrator notifications continue using `ADMIN_REPORT_EMAIL`/`TSG_ADMIN_EMAIL`.

## Important Supabase Auth detail

Supabase Auth's native password sign-in uses an **email or phone identifier**, not a standalone username. This implementation maps an admin-chosen username to a deterministic **internal, non-deliverable Supabase Auth email** (`tsg01@client-login.tsg.invalid`). The internal identity is not displayed as a client email and **must never be used for Gmail notifications**. The real contact email is collected separately on the required Organization Profile screen. `email_confirm: true` is set only by the administrator-only server function, not by the public client.

**Limitations:** We cannot live-test your hosted Supabase Auth policy here. If your project disallows reserved `.invalid` addresses, the account-create API will return an error; do not attempt to replace the suffix in only one file. In production, a dedicated identity provider with native username support or a username-to-real-email server workflow is preferable. Supabase's self-service **email password recovery won't work** for these internal sign-in addresses; keep administrator-driven password reset available. Do not enable uncontrolled public signups on the Auth project for an admin-provisioned-only system.

## Installation: order matters

1. Back up and commit your current source. Exclude all `.env` files and secrets.
2. Put `Business_Improvement_Studio_Client_Usernames_First_Last_Name.patch` in the project root.
3. Run:
   ```sh
   git apply --check Business_Improvement_Studio_Client_Usernames_First_Last_Name.patch
   git apply Business_Improvement_Studio_Client_Usernames_First_Last_Name.patch
   npm run typecheck
   npm test
   npm run build
   ```
4. **Run the NEW migration** `supabase/migrations/20261019000000_client_usernames.sql` in **Supabase → SQL Editor**. It only adds nullable columns, a check constraint, and a unique index; no existing records or credentials are changed. Run **only this new migration**, not the old initial migrations.
5. Deploy BOTH changed Edge Functions from this project directory (target the same Supabase project your Vercel app uses):
   ```sh
   npx supabase functions deploy admin-manage-clients --no-verify-jwt
   npx supabase functions deploy dispatch-assessment-notifications --no-verify-jwt
   ```
   If you have multiple Supabase projects, add `--project-ref YOUR_PROJECT_REF` to each command. Deploying Vercel alone does not update Supabase functions.
6. Deploy the frontend to Vercel using your existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. **No new Vercel environment variables or Google Apps Script edits are needed.**
7. Keep the existing `APP_ORIGIN`, `GOOGLE_APPS_SCRIPT_URL`, `GOOGLE_APPS_SCRIPT_SECRET`, and `ADMIN_REPORT_EMAIL` Supabase secrets unchanged.

## End-to-end test

1. Admin → Clients → Add client. First: `Jordan`, Last: `Lee`, Username: `TSG01`, temporary password with at least 12 characters. Create it once.
2. Try again using `tsg01` (case-insensitive duplicate). Expect a **username already exists** error, with no second account created.
3. In a private browser window, open your Vercel app, sign in as `TSG01` + the password. The new client should enter Organization Profile and provide a **real Contact email** along with required fields. Do not enter the internal username sign-in address.
4. Submit a small assessment. Verify the client confirmation arrives at the Organization Profile contact email and the admin submission notification arrives at your administrator address. Release findings and verify the findings-ready email and client report/download permissions.
5. Check Admin → Clients search by `TSG01` and by the saved contact email. Test deactivation and reactivation if desired.
6. **Regression:** Sign in as an existing email-based client and as your existing administrator. Verify their previous assessments, reports, approval flow, and Gmail notifications are intact.

## If account creation fails

- **`username already exists`:** Choose a different unique username.
- **`column profiles.username does not exist`:** Run the new SQL migration first.
- **`invalid email` from Supabase Auth:** Your Supabase Auth project rejects the internal identity domain; no partial client account should remain. Do not silently switch to a client-owned email or invent a reachable address; evaluate a different authentication strategy.
- **`Edge Function returned a non-2xx status`:** Ensure the new `admin-manage-clients` function is deployed and inspect its sanitized error response (do not share JWTs or secrets).
- **Client email not sent:** Check that the client has filled **Organization Profile → Contact email**. The Gmail dispatcher for username accounts deliberately ignores the internal Supabase email.

## Security and scope

- Passwords remain in Supabase Auth only; never stored in the app's profiles table or published into Vite variables.
- Unique username assignments are admin-only. RLS, inactive-account bans, private report downloads, and consultant approval remain as before.
- Existing email-based accounts are **not silently converted**. No bulk password reset or client data rewrite occurs.
- No secret/env file is included in the patch. There is no change to the Google Apps Script email templates or the report PDF logic.
