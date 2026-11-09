# TSG Studio — Administrator Client Password Reset

This patch adds a TSG-administrator-only **Reset password** action under **Admin Workspace → Clients** for all client-role identities: standalone clients, Company Administrators, and Team Contributors. It does not expose this action to Company Administrators or change the TSG administrator password-management process.

## Why this flow

New username accounts use non-deliverable `@client-login.tsg.invalid` authentication identifiers, so email reset links are not suitable. Instead, the TSG admin verifies a user's identity, generates a one-time 24-character temporary password via an authenticated server-side Supabase function, and shares it through a trusted channel. The password-replacement window is 24 hours; after expiry, TSG must issue another reset. The client signs in and is routed to a private password-replacement page before using the assessment workspace.

The temporary password is not persisted in application tables, sent in email, or logged by this feature. A short-lived SHA-256 proof of the high-entropy temporary password is stored only in protected Supabase Auth app metadata, so an older signed-in session cannot bypass the required password-change step without knowing the temporary password. The UI shows it once; closing it clears the display. Only an audit event is retained, recording the actor, target, timestamp, and result. Password hashes remain exclusively in Supabase Auth.

## Required deployment order

1. Back up your Supabase production database and preferably stage the release first.
2. Apply `supabase/migrations/20261115000000_client_admin_password_resets.sql`, after the November 14 consultant blueprint migration (if that migration is installed).
3. Redeploy the **existing** Edge Function from the project root:

   ```sh
   npx supabase functions deploy admin-manage-clients \
     --project-ref pptuzwwrfylohxhanlst \
     --no-verify-jwt --use-api
   ```

   The `--no-verify-jwt` setting is already required by this app's username-login architecture: the function independently verifies the bearer JWT with Supabase Auth and checks active TSG administrator status for administrator actions. Do not publish your Supabase service-role key in the frontend.
4. Validate locally: `npm run typecheck && npm run test && npm run build` and `node scripts/verify-admin-password-reset.mjs` plus `node scripts/verify-admin-password-reset-edge.mjs`.
5. Push and deploy the frontend to Vercel. Open **Admin → Clients**, choose a test account, reset its password, and sign in with the generated temporary credential. Verify that the first-login password change is required, then confirm the new password works and the original temporary password does not.
6. Run `supabase/verification/verify_client_admin_password_resets.sql` in Supabase SQL Editor to inspect the audit and pending-reset count.

## Security controls and limitations

- The Edge Function verifies a genuine Supabase session; only active TSG `profiles.role='admin'` users can initiate a reset.
- The target must be a `profiles.role='client'` account. This covers standalone users and members of organizations, but explicitly **excludes TSG administrators**.
- A server-generated, cryptographically secure password is returned only once, with no-store HTTP headers.
- Auth **app_metadata** contains the temporary-password-required marker; clients cannot clear it themselves. The owner must prove possession of the temporary password and choose a new one through the authenticated function before the marker is cleared.
- The existing `private.account_active` RLS helper is tightened to deny ordinary assessment-data access while a temporary password is pending. The frontend also redirects to the change-password page.
- **Existing authenticated sessions are not guaranteed to be revoked immediately by an admin password reset.** Previously issued JWTs may remain valid until expiration. The app's existing RLS checks using `private.account_active` block standard data access once the reset marker is set, but do not substitute for a comprehensive session-revocation strategy. For a suspected compromise, **deactivate the account as well**, and follow your incident-response procedures.
- A deactivated account remains inactive after password reset; it must be reactivated independently.
- This is an admin-initiated reset, not a self-service email recovery service. Do not share the temporary password by ordinary email, tickets or screenshots. Avoid leaving it in clipboard history.
- Do not change the production Auth password policies without separately testing user account creation and password recovery.

## Rollback

To disable the UI, revert this patch and redeploy the previous `admin-manage-clients` Edge Function. Keep the forward-only migration and audit table: they do not alter existing accounts with no pending resets.

**Before rolling back the password-replacement flow, finish any pending resets.** Otherwise those users will remain blocked by the new RLS check. If a reset is stuck, use a controlled TSG administrator recovery to update the Auth account and clear the app-metadata marker only after identity verification. Do not delete the original migrations or the Auth users. A future, audited cleanup migration can remove unused audit records if legally appropriate.
