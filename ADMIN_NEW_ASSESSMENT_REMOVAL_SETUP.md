# Remove New Assessment from Admin Workspace

This focused, frontend-only change removes the administrator's legacy **New assessment** entry points. In cloud mode, the admin assessment overview previously linked to `/assess`, which is a client onboarding flow and could open the organization-profile form. Administrators now stay in their management workspace.

## What changes

- **Admin > Assessment overview** no longer has a **New assessment** button.
- **Local-only admin dashboard** no longer offers a **New assessment** button.
- The landing route (`/`) redirects admins to the admin workspace; client landing content remains unchanged.
- **Local admin sidebar** no longer lists **New assessment**.
- Direct administrator navigation to `/assess`, `/assess/company`, or `/organization-profile` redirects to `/admin`, including bookmarked URLs. Existing assessment detail, review, result and report routes remain available.

## What stays unchanged

- Client accounts can still create and resume assessments and edit their own organization profiles.
- Saved organization profiles, question snapshots, answers, reports and notifications remain unchanged.
- The shared organization-profile backend is **not removed** because client onboarding and consent depend on it.
- Existing administrator client account management, assessment viewing, downloads, review, findings, and reports remain available.
- No Supabase schema migration, Edge Function deployment, or changes to RLS/storage policies are necessary.

## Installation

From the repository root:

```sh
git apply --check admin-new-assessment-removal-landing-compatible.patch
git apply admin-new-assessment-removal-landing-compatible.patch
npm run typecheck
npm test -- src/tests/adminAssessmentEntry.test.tsx
npm run build
```

## Smoke tests

1. Sign in as admin. Open **Admin dashboard / All client assessments** and confirm there is no **New assessment** button.
2. As admin, visit `/` and confirm it redirects to the admin workspace without showing client assessment creation buttons.
3. As admin, manually visit `/assess` and `/organization-profile`. Each should redirect to `/admin` without opening client onboarding.
4. Confirm the admin can still review client assessments, release findings, open reports and manage clients.
5. Sign in as a client and confirm **New assessment**, Organization Profile, autosave, submission and saved-assessment resume still work.

If `git apply --check` fails because other frontend patches changed the same JSX lines, do not use `git apply --reject`. Share the exact error and the current files so the patch can be rebased safely.
