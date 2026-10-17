# TSG Studio — Client Management & Account Deactivation

This update adds **Add client**, industry/name/status/assigned-area filters, Activate/Deactivate controls, and removes the “Built-in” badge on standard assessment areas.

## Before applying

Back up your source and Supabase database. The patch is based on the last uploaded ZIP **plus all previously delivered guided-assessment, saved-draft, auto-advance, archive and draft-scope fixes**. Do not apply it to the original ZIP without those patches.

No local `.env` files, API keys, passwords, or client information are included.

## Apply code and database migration

1. In the project root: `git apply --check Business_Improvement_Studio_Admin_Client_Management_Active_Status.patch`
2. If clean: `git apply Business_Improvement_Studio_Admin_Client_Management_Active_Status.patch`
3. Run `npm run typecheck && npm run build` (and `npm test` if available).
4. Open **Supabase → SQL Editor** and execute **only the new file** `supabase/migrations/20261017000000_client_management.sql`. Do not repeat previous migrations. Existing accounts default to **Active**. No assessment or report is deleted.
5. Deploy both new Edge Functions from your project folder:

   ```sh
   npx supabase functions deploy admin-manage-clients --no-verify-jwt
   npx supabase functions deploy download-assessment-report --no-verify-jwt
   ```

   These functions **validate the caller's Supabase JWT internally**. They require the usual Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` secrets. `APP_ORIGIN` should match your app's origin, e.g. `http://localhost:5173` for local tests; update it when deploying the frontend. Never use the service-role key in `VITE_` variables or browser code.
6. Restart the frontend (`npm run dev`).

**Deployment order matters:** run the migration and deploy both functions **before** using the updated screen or trying to download a stored PDF.

## Workflow

- **Admin → Clients → Add client:** enter contact name, email and a unique temporary password of at least 12 characters. Supabase Auth creates an email-confirmed **client** account; the admin's current login stays intact. Communicate the password through a secure channel; the app does not email or store the password. First-time clients still complete Organization Profile on login.
- **Search:** by contact name, organization name, industry or email; combine with Industry, Account status and Assigned area filters. Industry/organization name become available once the client completes Organization Profile.
- **Deactivate:** blocks fresh sign-ins (Supabase Auth ban), and database RLS blocks access even with an existing JWT. Existing assessment history and reports are preserved. The UI will sign out an inactive client when it checks their account status.
- **Reactivate:** removes the ban and restores the original account and its existing report-release permissions.
- **Assessment configuration:** remains available to administrators for active or inactive clients; assignment changes affect future assessments.
- **Stored PDFs:** the app now calls `download-assessment-report`, which checks authorization every time and sends the PDF response directly (no permanent signed download URL). Locally generated report downloads also re-check the account's access before generating a PDF.

## Important security limits

- Previously issued Supabase **signed URLs can work until their original expiration (60 seconds)**. A downloaded PDF or an email attachment cannot be retroactively taken away from a recipient. This patch blocks **new application-mediated downloads** after deactivation, not copies already obtained.
- A currently open tab may briefly show cached data; RLS prevents *new requests*, and the app refreshes account status on window focus and approximately every minute. For high-risk deployments, audit other API routes, use shorter JWT lifetimes, and add server-side monitoring.
- `APP_ORIGIN` is a same-origin check, not authentication. Both functions verify the signed-in user and enforce role/status independently.
- The administrator chooses an initial password; a client-facing self-service password-change/reset feature is recommended before a public production launch.

## Test plan

1. Confirm the five standard assessment area cards no longer contain “Built-in” badges. Archive/Restore still works for custom areas.
2. In **Admin → Clients**, add a **disposable test client** with a unique email. Verify the admin is *not* signed out during creation. Verify the newly created client can sign in and completes Organization Profile.
3. Set an industry, return as admin and search/filter by industry, name, email, status and assigned area.
4. Submit a test assessment, mark findings ready as admin, and test the client's PDF download.
5. Deactivate the client. Verify new sign-ins are blocked; in any already-open tab, try to retrieve assessments and a report. Test a stored PDF through the app; it should fail. Do not test access with previously downloaded files.
6. Reactivate and verify the existing assessment and released report are available without being recreated.
7. Test a different client to verify account isolation. Confirm the administrator account cannot be deactivated through this client UI.

If a function returns “not found”, confirm it has been deployed. If you receive an authorization error, confirm that the SQL migration succeeded and the caller is signed in as an **active admin**. If the UI reports “column is_active does not exist”, execute the migration before retrying.
