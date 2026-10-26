# Industry Performance Insights — installation and verification

## Purpose

This is a dedicated **admin-only** analytics page at `/admin/industry-benchmarks`. It uses the **existing** `admin_maturity_assessments` Supabase RPC, the frozen question snapshots, and the same `analyzeAssessment` / weighted maturity scorer as Organization Maturity Insights. No schema migration, new grants, Edge Function, npm package or secrets are required.

The page offers:
- Industry, organization, assessment domain, domain element, process / master-data area, date and monthly/quarterly filters.
- Anonymous industry maturity on a 1–5 scale, selected organization maturity, performance gaps and coverage.
- Color-coded domain / process comparison charts, date-based trend plots, detailed accessible tables and focus suggestions.
- A **Presentation view** that hides the filters and organization picker. Only the intentionally selected organization's name appears; other client organizations are never listed on charts, tables or tooltips.

## Privacy and interpretation rules

1. Only submitted, **released** (`review_status='ready'`) non-demo snapshots are used. This is a conservative choice: unreleased client findings are not part of shareable benchmark figures.
2. Industry is taken from each assessment's **frozen organization information**, not a later-edited profile. Industry comparisons are case- and surrounding-whitespace-insensitive.
3. Each owner account counts as one organization. The **latest relevant released assessment per owner** is used for the overall and each selected filter, regardless of how many times the owner has submitted.
4. When an organization is selected it is **excluded from the industry peer set** for all calculations, charts and time periods. If none is selected, the comparison uses all industry organizations.
5. Every aggregate (overall, domain, domain element, process, or time interval) is suppressed unless **at least five distinct peers have a scored response** for that group. Unanswered, Unknown, N/A, and informational answers do not count as scored. The interface does not disclose the exact count for suppressed groups.
6. The 1–5 score uses the existing question and domain weights, scoring and reverse-scoring rules. Organizations have equal weight. The percentage shown is a **percentage of the scale maximum**, not a percentage of questions answered or industry percentile. Coverage is separately available.
7. Time series group submissions by submission date. Each month/quarter can represent a different set of organizations. Missing or suppressed values are null, **not zero**, and trend lines never interpolate them.
8. Historical questionnaires can differ in content, question IDs and weighting. The page displays a warning when the peer group mixes questionnaire signatures; the comparison is **directional**, not a statistically representative measurement of an entire industry.
9. Screenshare/presentation mode hides selectors. This is a screen-sharing aid, **not a public sharing URL**. Do not distribute the route or an administrator session/token. The existing admin RPC requires a trusted administrator regardless of frontend routing.

## Installation

From your repository root:

```bash
git apply --check industry-performance-insights-admin.patch
git apply industry-performance-insights-admin.patch
npm run typecheck
npm run build
npm test -- src/tests/industryBenchmarkAnalytics.test.ts
```

Merge/deploy your frontend normally (such as via Vercel). **No database migration or new Supabase configuration is needed** if your deployed Supabase database already supports Organization Maturity Insights (`admin_maturity_assessments`, from migration `20261022000000_consultations_and_maturity_insights.sql`).

## Smoke test in your admin workspace

1. Sign in as admin and open **Industry Performance Insights** from the sidebar.
2. Pick an industry. Only real, released assessments should appear in aggregate calculations. With fewer than five scored organizations the industry figures are hidden.
3. Choose a client within the same industry. Its name/score appears; anonymous industry peers **exclude** that client. Compare domain and process rows; drill into exact scores and coverage in the expandable table.
4. Set domain / element / process filters. Check that they narrow the measured questions. Try a date range with no results; no zero-score bars should appear.
5. Toggle **Presentation view**. The organization picker and all editable filters disappear; no other client names appear. Exit to adjust filters.
6. Verify a normal client account cannot access `/admin/industry-benchmarks`, and cannot call `admin_maturity_assessments` directly.
7. Ensure your existing Organization Maturity Insights page is unchanged.

## Automated and local validation

The new test file covers the five-peer threshold, selected-account exclusion, review status / industry filtering, latest relevant snapshot selection, no-score exclusion, scoped domain/process options, time-series suppression and lack of mutations. The route is guarded by the existing `AdminFeature -> AdminOnly` wrapper. The historical service RPC already performs its own database administrator check and sends only scoring/scope and organization-name/industry data, not private contact information.

When the environment has macOS-specific node_modules, you may need `npm ci` on the local operating system to run Vitest / Vite; a clean TypeScript validation alone is not an end-to-end deployment test.

## Rollback

This patch changes only frontend TypeScript and documentation. Reverting its commit and redeploying the frontend removes the feature; it never alters assessments, answers, metadata or database permissions.
