# TSG Business Improvement Studio — Organization and Team Assessments

This change adds **a separate organization-based assessment workflow** alongside the existing individual-client workflow. It is based on the uploaded repository commit `9d14767` (including the recent archive/restore feature). All existing `profiles`, `organization_profiles`, `client_assessment_scopes`, `assessments`, assessment snapshots, published questions, PDF reports, reviews and email notifications remain in place.

## Deployment order (staging first)

1. **Back up your Supabase project** (database and private report storage), and test on a separate staging Supabase project before production. Do not run the new workflow with real clients before validating the organization's consent and email delivery configuration.
2. Apply `supabase/migrations/20261111000000_company_team_assessments.sql` **after** `20261110000000_manage_all_assessment_areas.sql`. The migration creates new organization/team/cycle tables, RLS policies, authorization RPCs and a narrow extension to the existing assessment-snapshot guard. It does not automatically link, reassign or convert any existing users or records.
3. **Redeploy** `supabase/functions/admin-manage-clients/index.ts` to your Supabase project. The edge function must retain its current JWT/admin validation, service-role secret and `APP_ORIGIN` setting. This is a real Edge Function deployment, not just a Vercel deployment. `dispatch-assessment-notifications` and the reporting functions must already be deployed and healthy.
4. Build and deploy the frontend to Vercel. Run `npm run typecheck`, `npm run test`, `npm run build` locally with compatible node modules.
5. Run the read-only verification SQL (below) and the isolated test suite: `node scripts/verify-company-team-assessments.mjs`. This test uses **in-memory PGlite**, not Supabase, and doesn't modify your database.

## Provision a new company

1. Sign in as the **TSG administrator** (the existing `profiles.role='admin'`; this role is **never assigned to a client company's lead**).
2. Admin Workspace → **Company teams** → **Add new organization**. Enter the official name and choose the industry using the same classifications as the existing Organization Profile. This creates the stable organization ID; the canonical organization name and industry are used in the final company report.
3. Admin Workspace → **Clients** → **Add client**. Pick the organization and **Company Administrator** role. Create the company's primary account using your existing username/password process (send the temporary password through a secure channel). A company can have **exactly one** primary administrator, and a user can belong to **only one** company. Existing client accounts can also be linked under Company teams.
4. Create additional client logins for HR, Finance, Technical or other representatives. Choose the same organization and **Team Contributor** role for each. **Do not use the TSG administrator role** for any company account.
5. In Company teams, select the organization, create a named cycle such as `2027 Annual Assessment`, then assign domains to the correct client account. For each domain, optionally enter a question count; blank means *all active detailed-assessment questions*. The server freezes an evenly spaced published question set at assignment. Each domain is assigned only once per cycle.
6. Company Administrator signs in and opens **Company workspace → Organization Profile**. Basic name/industry are prefilled from the organization. They complete required contact and organization details, check the organization-level consent, and save. The server records the authorizing account, UTC timestamp and version (`organization-consent-v1`). **Team members do not give another company-level consent** and cannot edit the shared profile; their company summary excludes tax IDs and personal contact details.
7. Each team member signs in using their **own username** and opens **Company workspace**. Only their assigned section(s) appear. Answers can be saved as drafts, auto-save while editing, and submitted when the required visible questions are complete. After submission, the section is read-only. **No separate department report, review notification or PDF is created.**
8. The Company Administrator sees submitted sections and can open each for read-only review. When **every** section is submitted and authorization is recorded, they select **Submit company assessment to TSG** once. A database transaction assembles the frozen questions and answers into **one** normal `public.assessments` row, owned by the Company Administrator, `stage='submitted'`. One normal TSG submission notification/outbox event is created. The existing TSG review/release and PDF download workflow processes that consolidated record; final company findings remain hidden until TSG releases them.

## Existing accounts and backward compatibility

- Unlinked legacy client accounts still see their existing Overview, Organization Profile, assessment creation, drafts, submissions and released findings. These flows are not migrated.
- Existing client accounts can be attached to a new organization without deleting any previous assessments or changing their original owner IDs. **Do not link an account in the middle of a legacy draft you intend to submit**: once linked, it must use company sections for new submissions. Existing submitted history is still readable.
- Organization-linked accounts cannot create or submit new legacy independent assessments, even by calling the Data API directly: the database scope guard enforces this, not just frontend routes.
- Company Administrators have their own workspace role (`organization_memberships.member_role='company_admin'`), **not** global TSG administrator privileges. They cannot see other client organizations, create users, assign sections, release reports, or modify another team's answers.
- Team contributors can read and submit their assigned sections but cannot view other teams' answers or the company-wide report. A Company Administrator can review all sections for their own company. The team directory API intentionally returns **display names only**, not private login emails or contact details.
- Account deactivation still uses the existing `admin-manage-clients` function, which blocks sign-in and all company RPC access. Section/history records remain.
- Every reportable company submission belongs to **one company administrator account**. In current analytics, new company cycles therefore no longer count each department as a separate account. Historical unrelated accounts remain separate until explicitly reconciled; the migration never guesses that two older account names mean the same company.

## Invariants and current scope

- Only TSG can create organizations, link accounts, start cycles and assign sections.
- A cycle contains one assignee per assessment domain. Distinct domains may have the same assignee. Changing assigned person, question count or freezing scope **after the section is created** requires a new cycle; submitted records are never silently rewritten. A company-admin role transfer or reassignment workflow is **not included** in this initial release; contact TSG to manage primary-account changes safely.
- A user cannot belong to two organizations. Organization names are unique case-insensitively.
- Section records are not published as regular assessments. Finalization requires company-level authorization and all section statuses `submitted`. Multiple clicks cannot create duplicate reports.
- A final report is a standard assessment snapshot, compatible with existing weighted maturity scoring, recommendations, review/release, PDF generation, notification queue and report-download RLS. The organization cycle ID is recorded in the final snapshot for auditability.
- The final report and its dependent records are protected against accidental deletion. TSG can release findings using its **existing Admin dashboard**.
- Existing general client username-based login is retained. **Email invitation/MFA, team reassignment, consent withdrawal and multiple primary administrators** are potential follow-on changes; do not assume they are implemented.

## Production verification (read-only)

```sql
-- In a fresh installation these values are zero until you create organizations:
SELECT count(*) AS organizations FROM public.client_organizations;
SELECT member_role,count(*) FROM public.organization_memberships GROUP BY member_role;
SELECT status,count(*) FROM public.organization_assessment_cycles GROUP BY status;
SELECT status,count(*) FROM public.organization_assessment_sections GROUP BY status;
-- Finalized company cycles must point to exactly one existing submitted assessment.
SELECT c.id,c.final_assessment_id,a.stage,a.owner_id
FROM public.organization_assessment_cycles c
LEFT JOIN public.assessments a ON a.id=c.final_assessment_id
WHERE c.status='submitted';
```

## Deployment acceptance checklist

- [ ] Old client login, profile saving, old draft, submission and released PDF still work.
- [ ] TSG Admin can create an organization; username account provisioning works after Edge redeployment.
- [ ] A Company Administrator can log in, prefill/complete their profile and record authorization.
- [ ] A contributor sees only their assignments, and cannot use the old *New Assessment* route to create a separate report.
- [ ] Two different members can submit independent department sections. The Company Administrator can read both but edit neither.
- [ ] The consolidated submission button is disabled while a required section remains open or consent is missing.
- [ ] Completing the cycle creates exactly **one submitted assessment** in TSG Admin, with domain scores and one releasable PDF.
- [ ] The Company Administrator can access the released company report; a contributor cannot.
- [ ] Cross-company membership and report/section access return no data, including through direct Supabase Data API queries.
- [ ] Test on mobile and desktop, and verify mail dispatcher delivery or manual retry on failure.

**Rollback:** Before activating real organization accounts, reverting the frontend and Edge Function leaves the new database tables unused. Do **not** drop or truncate organization tables after team data exists; preserve the backup and use a controlled migration instead. Existing single-account assessments continue to work under the old frontend for **unlinked** accounts.
