# Global Process Intelligence — installation and rollback

This is an **opt-in, admin-only** third layer on the existing Industry Performance Insights page. It does **not** create a global TSG 1–5 maturity score. Existing client and TSG peer maturity scores are unchanged. Real, published external indicators are shown in their own units, with geography, observation period, mapping, source link, and verification timestamp. No fake values or sample rows are inserted into Supabase.

## Sources implemented

| Provider | Official code | Meaning | Scope | TSG thematic mapping |
|---|---|---|---|---|
| World Bank | `LP.LPI.OVRL.XQ` | Country Logistics Performance Index (1–5, **not TSG maturity**) | USA | Distribution/logistics context |
| World Bank | `IT.NET.USER.ZS` | Individuals using internet, % population | USA / WLD aggregate | Technical digital-access context |
| World Bank | `SL.UEM.TOTL.ZS` | Unemployment rate, % labor force | USA / WLD | HR workforce context |
| World Bank | `SL.GDP.PCAP.EM.KD` | GDP per employed person, constant 2021 PPP $ | USA / WLD | Finance/productivity context |
| U.S. BLS | `PRS85006092` | Nonfarm business labor productivity **% change at annual rate, quarterly** | USA only | Finance/performance context |

Official documentation: [World Bank Indicators API](https://datahelpdesk.worldbank.org/knowledgebase/articles/889392), [BLS API](https://www.bls.gov/developers/api_signature_v2.htm), [OECD API](https://www.oecd.org/en/data/insights/data-explainers/2024/09/api.html), [APQC usage terms](https://www.apqc.org/terms-of-service). OECD is intentionally not fetched until a specific SDMX dataset and dimension mapping are verified. APQC data is **not scraped**; consider licensed access separately.

The TSG industry filter **does not filter the national/international aggregates**. This is stated prominently in the UI. External source values are contextual evidence, not directly comparable company operational KPIs or maturity ratings. Process matching uses conservative keyword mappings and discloses limitations. Dates reflect the actual **observation period**, never the date the code ran. When source publication timestamp is unavailable, it is shown as *not supplied*.

## Deployment order

1. Back up your Supabase project and try staging first. The patch is based on the uploaded `business-improvement-studio(6).zip` **after** the Company & Team Assessments, auto-next, and test-fix patches.
2. Apply the Git patch and deploy migration `supabase/migrations/20261112000000_global_process_intelligence.sql` after migration `20261111000000_company_team_assessments.sql`. Use your normal Supabase CLI migration flow.
3. Deploy the **new** Edge Function, not the existing client-management function:

   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   npx supabase functions deploy refresh-global-benchmarks --project-ref YOUR_PROJECT_REF --no-verify-jwt --use-api
   ```

   This function **itself** verifies either an active TSG administrator's Supabase JWT or a dedicated secret for trusted scheduled calls. No endpoint permits anonymous ingestion. `APP_ORIGIN` should match your frontend site. Never put a service role key or the cron secret into Vite environment variables or Git.
4. Run `npm run typecheck && npm run test && npm run build` locally and `node scripts/verify-global-process-intelligence.mjs` (in-memory PostgreSQL security test).
5. Deploy Vercel. Open **Admin Workspace → Industry Performance Insights → Global settings**. The new module starts **OFF**. Enable it, choose World Bank and BLS, then click **Refresh now**. Verify real source values and click the original official-source links before presenting anything to a client.

## Optional recurring refresh (admin-selected daily, weekly, or manual)

The scheduler is NOT installed by the migration. If you want unattended refreshes, deploy and manually test the Edge Function first. The admin UI stores a daily/weekly/manual schedule. Supabase Cron runs a **daily check** at 03:00 UTC; the backend decides whether a fetch is due, with an atomic lease to prevent concurrent jobs. OFF/manual mode prevents all automated external fetches.

1. Generate one high-entropy secret locally:

   ```bash
   export GLOBAL_BENCHMARK_CRON_SECRET="$(openssl rand -hex 32)"
   npx supabase secrets set "GLOBAL_BENCHMARK_CRON_SECRET=$GLOBAL_BENCHMARK_CRON_SECRET" --project-ref YOUR_PROJECT_REF
   ```

2. Enable Supabase Cron (`pg_cron`), `pg_net`, and Vault. In the **Supabase Dashboard Vault** add two secrets: `global_process_project_url` with value `https://YOUR_PROJECT_REF.supabase.co`, and `global_process_scheduler_secret` with the **same random secret** generated in Step 1. Do not commit or paste credentials into version-controlled SQL.
3. In Supabase SQL Editor, schedule this job:

   ```sql
   select cron.schedule(
     'tsg-global-process-refresh-check', '0 3 * * *',
     $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name='global_process_project_url')
             || '/functions/v1/refresh-global-benchmarks',
       headers := jsonb_build_object('Content-Type','application/json',
         'x-global-benchmark-cron','true','x-global-benchmark-secret',
         (select decrypted_secret from vault.decrypted_secrets where name='global_process_scheduler_secret')),
       body := '{}'::jsonb, timeout_milliseconds := 6000
     );
     $$
   );
   ```

   The request **triggers** the function; source calls then run within the Edge Function. Supabase warns that decrypted HTTP headers may temporarily be visible in the `pg_net` request queue: use a dedicated rotation-ready secret, never your service-role key. See [Supabase scheduled functions](https://supabase.com/docs/guides/functions/schedule-functions).

No new data is invented during API downtime. Existing previously verified observations are retained; the page shows warnings for partial or failed checks. A check does not mean the provider published new data. A BLS unregistered API call may be rate-limited; the latest actual source data should be verified in the browser.

## Security, data and compatibility

- The feature switch is OFF by default. Admin-only RLS permits only settings updates from the browser. Only service role can write observations, audit runs, and verification timestamps. Client roles cannot view global data or run backend refreshes.
- Current assessments, answers, company profiles, authorization records, reports, PDFs, notifications, scoring and client routes remain untouched.
- Industry peer comparisons now group linked company/team logins into **one organization** in memory; no database assessment is modified. Historical unlinked users remain independent. The five-peer suppression threshold is preserved.
- Sample Data mode does not combine simulated records with real global values. No external values influence TSG scores.
- Historical source values are version-audited by `first_seen_at`, `last_verified_at`, and `last_changed_at`. If a source revises a past observation, the current verified value replaces it while retaining first-seen provenance; this first release does **not** store a separate full history of all past revisions.

## Safe rollback / reversal

**Immediate:** turn **Enable global module OFF** in the admin UI. Existing Industry Insights continue normally and the Cron checker no longer triggers external fetches.

**Uninstall recurring job:**

```sql
select cron.unschedule('tsg-global-process-refresh-check');
```

**Remove code** (assuming the patch is the most recent change):

```bash
git apply --check -R global-process-intelligence-opt-in.patch
git apply -R global-process-intelligence-opt-in.patch
```

Or `git revert` the commit containing it. Optionally remove the isolated `refresh-global-benchmarks` Edge Function. Do **not** roll back earlier client/team migrations.

**Optional data removal after backup only:** remove the isolated external tables and function, which deletes only imported global observations and audit logs, not client assessment records:

```sql
DROP FUNCTION IF EXISTS public.claim_global_benchmark_refresh(boolean);
DROP TABLE IF EXISTS public.global_benchmark_refresh_runs;
DROP TABLE IF EXISTS public.global_benchmark_observations;
DROP TABLE IF EXISTS public.global_benchmark_settings;
DROP FUNCTION IF EXISTS private.preserve_global_observation_audit();
```

## Acceptance checklist

- [ ] Full local tests, TypeScript, production build
- [ ] New migration + Edge Function deployed in staging
- [ ] Global settings OFF by default
- [ ] Unauthorized client blocked from reading/updating global data
- [ ] Admin manual refresh fetches real values from official APIs
- [ ] Indicators show correct units, geography, observed periods, reference URLs, and mapping warnings
- [ ] Demo mode excludes live global indicators
- [ ] Daily/weekly/manual setting and Cron check verified separately
- [ ] OFF and Cron unschedule verified; existing TSG benchmark remains functional
