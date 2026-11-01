-- Opt-in external context module. Independent of assessments, scoring and reports.
-- Rollback: GLOBAL_PROCESS_INTELLIGENCE_SETUP.md (disable first; no destructive rollback automatically).
create table public.global_benchmark_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  frequency text not null default 'weekly' check (frequency in ('daily','weekly','manual')),
  world_bank_enabled boolean not null default true,
  bls_enabled boolean not null default true,
  oecd_enabled boolean not null default false,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);
insert into public.global_benchmark_settings(id) values(true);

create table public.global_benchmark_observations (
  id bigint generated always as identity primary key,
  provider text not null check (provider in ('world_bank','bls','oecd')),
  metric_key text not null,
  metric_label text not null,
  geographic_code text not null,
  geographic_label text not null,
  domain_id text not null,
  mapping_note text not null,
  measurement_unit text not null,
  observation_period text not null,
  observation_value numeric not null check (observation_value > -1000000000000 and observation_value < 1000000000000),
  source_url text not null check (source_url like 'https://%'),
  source_period_date date,
  source_published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_verified_at timestamptz not null default now(),
  last_changed_at timestamptz not null default now(),
  unique(provider,metric_key,geographic_code,observation_period)
);
create index global_observation_domain_idx on public.global_benchmark_observations(domain_id,metric_key,observation_period);

create table public.global_benchmark_refresh_runs (
  id bigint generated always as identity primary key,
  requested_by text not null check (requested_by in ('manual','scheduled')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  status text not null default 'running' check (status in ('running','success','partial','failed','skipped')),
  imported_count integer not null default 0,
  details jsonb not null default '{}'::jsonb
);

alter table public.global_benchmark_settings enable row level security;
alter table public.global_benchmark_observations enable row level security;
alter table public.global_benchmark_refresh_runs enable row level security;

create policy "TSG admins see global settings" on public.global_benchmark_settings
  for select to authenticated using ((select private.is_admin()));
create policy "TSG admins configure global module" on public.global_benchmark_settings
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "TSG admins see sourced observations" on public.global_benchmark_observations
  for select to authenticated using ((select private.is_admin()));
create policy "TSG admins see refresh audit" on public.global_benchmark_refresh_runs
  for select to authenticated using ((select private.is_admin()));
-- Authenticated users may change ONLY the feature flag and refresh/source controls.
-- Server-side timestamps, data, provenance and audit logs are service-role only.
revoke all on public.global_benchmark_settings, public.global_benchmark_observations, public.global_benchmark_refresh_runs from anon,authenticated;
grant select on public.global_benchmark_settings,public.global_benchmark_observations,public.global_benchmark_refresh_runs to authenticated;
grant update(enabled,frequency,world_bank_enabled,bls_enabled,oecd_enabled) on public.global_benchmark_settings to authenticated;
-- OECD is reserved for a separately verified adapter and stays disabled in this release.
-- Do not give the browser INSERT/UPDATE access to external observations.

-- Preserve provenance across idempotent resynchronizations.
create or replace function private.preserve_global_observation_audit() returns trigger
language plpgsql set search_path='' as $$
begin
  new.first_seen_at:=old.first_seen_at;
  if new.observation_value is not distinct from old.observation_value
     and new.measurement_unit is not distinct from old.measurement_unit
     and new.source_url is not distinct from old.source_url then
    new.last_changed_at:=old.last_changed_at;
  else
    new.last_changed_at:=now();
  end if;
  return new;
end;
$$;
create trigger preserve_external_observation_audit before update on public.global_benchmark_observations
  for each row execute function private.preserve_global_observation_audit();

-- Backend-only atomic lease. Scheduled refresh interval also enforced here.
create or replace function public.claim_global_benchmark_refresh(p_scheduled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare claimed boolean;
begin
  if current_setting('request.jwt.claim.role',true) <> 'service_role' then
    raise exception 'Backend service role required' using errcode='42501';
  end if;
  update public.global_benchmark_settings set last_attempt_at=now(),updated_at=now()
    where id=true and enabled=true
    and (last_attempt_at is null or last_attempt_at < now()-interval '60 seconds')
    and (not p_scheduled or (frequency <> 'manual' and
      (last_attempt_at is null or last_attempt_at < now() -
      (case frequency when 'daily' then interval '24 hours' else interval '7 days' end))))
    returning true into claimed;
  return coalesce(claimed,false);
end;
$$;
revoke all on function public.claim_global_benchmark_refresh(boolean) from public,anon,authenticated;
grant execute on function public.claim_global_benchmark_refresh(boolean) to service_role;

comment on table public.global_benchmark_observations is 'Real external official-API observations only; no demo data; contextual indicators are not TSG maturity scores.';
comment on column public.global_benchmark_observations.source_published_at is 'Nullable because providers do not always expose a per-observation publication timestamp.';
