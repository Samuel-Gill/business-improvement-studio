# Industry Performance Insights — file-only sample data

## What the two buttons do

Open **Admin Workspace → Industry Performance Insights** and click **Load Sample Data**. The page uses the bundled `src/data/industryBenchmarkSample.json` fixture (transformed in-memory by `src/services/industryBenchmarkSample.ts`). It automatically selects the fictional Manufacturing industry and an example organization so the cards, charts, 1–5 scores, gaps, process/domain comparisons and five-quarter trend immediately display.

- The file contains **three synthetic industries, 24 fictional organizations, 12 questions and 120 simulated released assessments** (five quarters of data for each organization).
- All names begin with `DEMO —`, use fake contacts, and display **SAMPLE DATA ACTIVE — ILLUSTRATIVE RESULTS ONLY** on the page *including Presentation view*.
- Scores are reproducible, illustrative 1–5 maturity answers. They use the **existing** scoring and industry benchmark functions; results are not externally sourced industry estimates.
- The page's existing minimum of **five separately scored peer organizations** is enforced, even in demo mode.
- **Clear Sample Data** discards the in-memory sample and restores the live dataset and default filters. The demo is cleared automatically if you navigate away or reload the page; nothing is saved to localStorage, Supabase tables, Auth, Storage, or browser databases.
- Live and demo records are never combined. The normal admin backend call may still run when the page mounts. If that fails (for example while testing locally without Supabase), demo mode still works; clearing it returns to the live/error view.
- **Refresh live** is disabled while the demo is active. Exit Presentation view to access either data button.

## Installation

This is a **follow-up** patch. Apply it *after* `industry-performance-insights-admin.patch` is installed:

```bash
git apply --check industry-performance-insights-sample-mode.patch
git apply industry-performance-insights-sample-mode.patch
npm run typecheck
npm run build
npm test -- src/tests/industryBenchmarkSample.test.ts
```

There is no database migration, Edge Function deployment, API change, npm package change, or environment variable change. Only the frontend needs redeploying on Vercel.

## Checks to perform

1. Load the page as an admin. Without sample data, the original released-assessment dashboard remains as before.
2. Click **Load Sample Data**. Confirm the amber sample-data banner, industry/organization defaults, domain/process chart bars, metrics and quarterly trend are visible. Try Healthcare, Retail & ecommerce, domain, domain element, business process and date filters.
3. Toggle Presentation view. The synthetic-data banner must remain in place. Exit it again.
4. Click **Clear Sample Data**. Confirm the synthetic company names disappear, default filters return and the page shows your real database (or the original live-loading error/empty state).
5. Confirm no new Supabase records, network writes or storage objects were created. Test an ordinary client account to confirm the route is still admin-only.

This patch only modifies the Industry Performance Insights page and adds the fixture, fixture adapter, tests and instructions. No existing question bank, assessment, industry value, permission, or published client report is changed.

## Rollback

Revert this frontend-only patch and redeploy. The sample file is not an import script, and clearing sample data never deletes anything in Supabase.
