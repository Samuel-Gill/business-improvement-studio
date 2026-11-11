-- Organization details are collected once per client account.
-- Each assessment keeps its immutable snapshot of company details at creation time.
create table if not exists public.organization_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_name_required check(length(btrim(coalesce(data->>'organizationName',''))) >= 2),
  constraint organization_location_count check(
    data ? 'numberOfLocations' and
    jsonb_typeof(data->'numberOfLocations') = 'number' and
    (data->>'numberOfLocations')::numeric >= 1
  )
);
alter table public.organization_profiles enable row level security;
revoke all on public.organization_profiles from anon,authenticated;
grant select,insert,update on public.organization_profiles to authenticated;
drop policy if exists "Organization owner can read" on public.organization_profiles;
create policy "Organization owner can read" on public.organization_profiles
  for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists "Organization owner can create" on public.organization_profiles;
create policy "Organization owner can create" on public.organization_profiles
  for insert to authenticated with check(owner_id=(select auth.uid()));
drop policy if exists "Organization owner can edit" on public.organization_profiles;
create policy "Organization owner can edit" on public.organization_profiles
  for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));

-- Release is a column outside user-submitted JSON. Clients have no UPDATE grant to it.
alter table public.assessments add column if not exists review_status text not null default 'pending';
alter table public.assessments add column if not exists review_released_at timestamptz;
alter table public.assessments add column if not exists review_released_by uuid references auth.users(id);
do $$ begin
  if not exists (select 1 from pg_constraint where conname='tsg_assessment_review_status_valid' and conrelid='public.assessments'::regclass) then
    alter table public.assessments add constraint tsg_assessment_review_status_valid check (review_status in ('pending','ready'));
  end if;
end $$;

-- Security definer performs its own admin authorization and validates submission state.
create or replace function public.set_assessment_review_status(p_assessment_id uuid,p_ready boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not private.is_admin() then
    raise exception 'Only TSG administrators can release findings' using errcode='42501';
  end if;
  if not exists (select 1 from public.assessments where id=p_assessment_id and stage='submitted') then
    raise exception 'Only submitted assessments can be released';
  end if;
  update public.assessments
     set review_status=case when p_ready then 'ready' else 'pending' end,
         review_released_at=case when p_ready then now() else null end,
         review_released_by=case when p_ready then (select auth.uid()) else null end
   where id=p_assessment_id;
end;
$$;
revoke all on function public.set_assessment_review_status(uuid,boolean) from public,anon;
grant execute on function public.set_assessment_review_status(uuid,boolean) to authenticated;

-- Stored PDF rows and storage downloads are denied to clients until released.
drop policy if exists "reports read owner or admin" on public.reports;
create policy "reports read released owner or admin" on public.reports for select to authenticated
  using((select private.is_admin()) or (
    owner_id=(select auth.uid()) and exists (
      select 1 from public.assessments a
      where a.id=assessment_id and a.owner_id=(select auth.uid())
        and a.stage='submitted' and a.review_status='ready'
    )
  ));
drop policy if exists "storage view owner or admin" on storage.objects;
create policy "storage view released owner or admin" on storage.objects for select to authenticated
  using(bucket_id='assessment-reports' and exists (
    select 1 from public.reports r
    join public.assessments a on a.id=r.assessment_id
    where r.storage_path=name and (
      (select private.is_admin()) or
      (r.owner_id=(select auth.uid()) and a.owner_id=(select auth.uid())
       and a.stage='submitted' and a.review_status='ready')
    )
  ));
