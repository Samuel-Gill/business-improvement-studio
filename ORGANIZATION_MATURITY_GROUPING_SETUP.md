# Organization Maturity Insights — company-team alignment

## Why

The former Organization Maturity Insights page grouped submissions by `assessments.owner_id` and described every client login as one organization. Company Teams introduced a separate legal organization identity, so a Company Administrator and multiple departmental accounts must not be counted as separate organizations.

## Changes

- Both **Organization Maturity Insights** and **Industry Performance Insights** use the same `readOrganizationGroupedMaturityAssessments()` loader and `groupIndustryOwners()` normalizer.
- Company-linked account IDs are mapped to stable `organization:<client_organizations.id>` identities. The current organization's authoritative name and industry are used for labels and industry filters.
- Standalone/unlinked clients retain their existing account-based identity. Similar names do not trigger automatic merging.
- Latest mode chooses the latest *matching submission per organization*, rather than per login. Historical mode gives each organization equal weight after averaging its matching submissions. Trend/drilldown links retain their original assessment IDs.
- Only submitted assessment snapshots from the existing privileged maturity RPC are included; individual department draft/section submissions are not counted as company assessments.
- The account-status filter applies to the submitting login, **not** an organization's administrative status. This is disclosed in the UI.
- Both membership and organization lookups use keyset pagination to avoid Supabase's default 1,000-row response cap. If membership verification fails, analytics fail closed rather than silently double-counting organizations.
- This is a **frontend and analytics code only** update. No SQL, Edge Function or schema changes are required beyond the existing Company Teams deployment.

## Deploy / verify

1. Apply this patch after Company Teams and Global Insights selective rollback.
2. `npm run typecheck && npm run test && npm run build`
3. Deploy the frontend through the normal Git/Vercel flow.
4. In Admin > Organization Maturity Insights, confirm that an organization with multiple linked accounts appears only once, including in latest/historical comparison, the organization dropdown, and industry filters. Select the company and check that drilldown links still open original submissions. Check a standalone client remains its own organization.
5. Check Industry Performance Insights remains functional and observes the five-peer privacy threshold.

## Caveats

- A company team's **final consolidated assessment** is the normal reportable submission; drafts and individual section submissions are not included.
- Historical independently submitted assessments from accounts that are **now linked** to a company will also be grouped under that organization. Latest mode selects one newest submission across these accounts; use Historical mode to inspect multiple past submissions. Questionnaire scopes may differ, so interpret trends cautiously.
- Unlinked historical accounts are **not automatically merged**. Link them in the TSG Admin Workspace only after verifying their membership.
- The underlying archived questions, assessment answers, scoring algorithm, report permissions and stored PDF files are untouched.
