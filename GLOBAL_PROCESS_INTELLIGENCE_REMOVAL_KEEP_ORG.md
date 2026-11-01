# Remove optional Global Process Intelligence while keeping organization-level Industry Insights

This removal applies to the **Global Process Intelligence** feature originally installed using `global-process-intelligence-opt-in.patch`. It preserves `src/services/industryOrganizationGrouping.ts` and the organization membership lookups on `src/pages/IndustryBenchmarksPage.tsx`. No client assessment, score, company profile, team submission, or historical report is modified.

## Before the code change

1. Make a Git commit (or stash) of all current working tree changes and take a Supabase backup. Double-check the Supabase project target.
2. In **Admin > Industry Performance Insights > Global settings**, turn **Enable global module** OFF. Alternatively, in the Supabase SQL Editor, run:

   ```sql
   UPDATE public.global_benchmark_settings SET enabled = false, updated_at = now() WHERE id = true;
   ```

   This query applies only if migration `20261112000000_global_process_intelligence.sql` was deployed.
3. If a Supabase Cron job was created, deactivate/delete the job **named exactly** `tsg-global-process-refresh-check` using Supabase > Cron. Or first check for it in `cron.job`, then unschedule it if present. Do not delete unrelated scheduled jobs.

## Apply selective source-code removal

From your repository root:

```bash
# Do not reverse the ORIGINAL Global Process Intelligence patch.
git status --short
git apply --check remove-global-intelligence-keep-organization-insights.patch
git apply remove-global-intelligence-keep-organization-insights.patch
npm run typecheck
npm run test
npm run build
```

This removes the optional global UI, its frontend helper, the global-only parser, the refresh Edge Function's local source, and global-specific test tools. It **preserves** the original already-applied migration file as schema/migration history, and adds an independent regression test for grouping. It does not touch the company/team migration.

Commit and deploy the resulting frontend to Vercel. Recheck that Industry Insights still groups accounts belonging to one organization as one peer and that the minimum-five-peers policy remains.

## Clean up the deployed Edge Function (after disabling Cron)

If the global refresh function has been deployed to this project, remove that function only:

```bash
npx supabase functions list --project-ref YOUR_PROJECT_REF
npx supabase functions delete refresh-global-benchmarks --project-ref YOUR_PROJECT_REF
```

This does not delete `admin-manage-clients` or other Edge Functions. The local function code is removed by the Git patch above. You may later remove the dedicated `GLOBAL_BENCHMARK_CRON_SECRET` secret and its associated Vault secret records after confirming they are used by no other integration; never delete shared Supabase credentials.

## Database rollback: safe default is to keep the dormant isolated tables

**Do not delete the original migration** `20261112000000_global_process_intelligence.sql` from source control and do not edit its content: it has already been recorded by the Supabase migration system. With `enabled=false`, no Cron job, and the deployed Edge Function removed, the global tables are dormant and isolated from normal assessments and reports. No database rollback is necessary to restore Industry Insights.

If you later want to remove external-data tables permanently, create a NEW, forward-only migration after backing up/exporting the observations, and remove only these isolated objects:

```sql
DROP FUNCTION IF EXISTS public.claim_global_benchmark_refresh(boolean);
DROP TABLE IF EXISTS public.global_benchmark_refresh_runs;
DROP TABLE IF EXISTS public.global_benchmark_observations;
DROP TABLE IF EXISTS public.global_benchmark_settings;
DROP FUNCTION IF EXISTS private.preserve_global_observation_audit();
```

This **destroys stored external observations and audit history**; it is optional and not included in this rollback patch. If Cron or the Edge Function still runs, remove them first.

## Verification checklist

- Admin Industry Insights still shows organization vs TSG industry, with no global panel/settings.
- Two linked department logins for the same company count as one organization.
- The selected company is excluded from its industry peer mean.
- Unlinked historical accounts still appear independently; no assessment or report records are rewritten.
- The Global refresh function is no longer deployed and the scheduled Cron job is absent/inactive.
- The `20261112000000` migration stays in migration history; no unrelated migrations or company/team tables are removed.
