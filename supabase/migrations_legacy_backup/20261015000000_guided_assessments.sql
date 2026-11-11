-- Apply AFTER 20261014000000_organization_profiles_review_release.sql.
-- Additive changes only: existing records, users, answers, findings, and reports remain untouched.
create table if not exists public.assessment_domains (
  id text primary key check(id ~ '^[a-z][a-z0-9_-]{1,49}$'),
  label text not null check(length(btrim(label)) between 2 and 100),
  description text not null default '', position integer not null default 0,
  active boolean not null default true
);
insert into public.assessment_domains(id,label,description,position) values
 ('legal','Legal & Compliance','Licensing, contracts, policy and regulatory obligations.',0),
 ('finance','Finance & Accounting','Cash flow, financial reporting and internal controls.',1),
 ('operations','Operations & Process','Delivery, quality, customers and operational effectiveness.',2),
 ('hr','People & Organization','Recruitment, people development and workplace practices.',3),
 ('technology','Technology & Digital','Systems, information security and digital capabilities.',4)
on conflict(id) do nothing;

create table if not exists public.process_types (
 id text primary key check(id ~ '^[a-z][a-z0-9_-]{1,49}$'),
 name text not null check(length(btrim(name)) between 2 and 120),
 description text not null default ''
);
insert into public.process_types(id,name,description) values
 ('operational','Operational (Core)','Processes that deliver value to customers and generate revenue.'),
 ('support','Support','Processes that enable and support the organization.'),
 ('management','Management','Processes that direct, monitor and govern the organization.')
on conflict(id) do nothing;

create table if not exists public.process_catalog (
 id text primary key check(id ~ '^[a-z][a-z0-9_-]{1,69}$'),
 type_id text not null references public.process_types(id),
 parent_id text references public.process_catalog(id),
 name text not null check(length(btrim(name)) between 2 and 150),
 description text not null default '', example text not null default '',
 constraint different_parent check(parent_id is null or parent_id<>id)
);
insert into public.process_catalog(id,type_id,name,description,example) values
 ('service-delivery','operational','Product Manufacturing / Service Delivery','Activities involved in producing goods or delivering services to customers.','A consulting team follows a defined process from kickoff to final delivery.'),
 ('order-to-cash','operational','Order-to-Cash','From accepting a customer order through invoicing, payment collection and recording revenue.','Confirm order, deliver service, send invoice, receive payment.'),
 ('sales-marketing','operational','Sales and Marketing','Attracting prospects, qualifying leads and building customer relationships.','Generate leads, qualify, propose, sign the contract.'),
 ('human-resources','support','Human Resources','Recruitment, onboarding, development, reviews and workforce administration.','Hire an employee and complete an onboarding checklist.'),
 ('information-technology','support','Information Technology (IT)','Managing business systems, access, infrastructure, security and technical support.','Create staff accounts and remove access promptly on departure.'),
 ('finance-accounting','support','Finance and Accounting','Budgeting, bookkeeping, financial controls and reporting.','Reconcile bank accounts and review statements monthly.'),
 ('strategic-planning','management','Strategic Planning','Setting business direction, objectives, priorities and resource allocation.','Establish annual goals and review progress quarterly.'),
 ('performance-management','management','Performance Management','Tracking performance against targets and improvement plans.','Review KPIs and improvement actions each month.'),
 ('compliance-auditing','management','Compliance and Auditing','Identifying obligations, testing controls and documenting corrective actions.','Complete a compliance review and log corrective actions.')
on conflict(id) do nothing;

create table if not exists public.client_assessment_scopes (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 domain_ids text[] not null check(cardinality(domain_ids)>0),
 updated_at timestamptz not null default now(),
 updated_by uuid references auth.users(id)
);
create index if not exists tsg_scope_owner on public.client_assessment_scopes(owner_id);

alter table public.assessment_domains enable row level security;
alter table public.process_types enable row level security;
alter table public.process_catalog enable row level security;
alter table public.client_assessment_scopes enable row level security;
revoke all on public.assessment_domains,public.process_types,public.process_catalog,public.client_assessment_scopes from anon,authenticated;
grant select,insert,update on public.assessment_domains,public.process_types,public.process_catalog to authenticated;
grant select,insert,update on public.client_assessment_scopes to authenticated;
-- Existing question-bank grants lacked INSERT, so newly created questions were rejected.
grant insert(id,content,position,active) on public.question_bank to authenticated;

drop policy if exists "assessment domains read" on public.assessment_domains;
create policy "assessment domains read" on public.assessment_domains for select to authenticated using(true);
drop policy if exists "assessment domains write admin" on public.assessment_domains;
create policy "assessment domains write admin" on public.assessment_domains for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));
drop policy if exists "process types read" on public.process_types;
create policy "process types read" on public.process_types for select to authenticated using(true);
drop policy if exists "process types write admin" on public.process_types;
create policy "process types write admin" on public.process_types for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));
drop policy if exists "process catalog read" on public.process_catalog;
create policy "process catalog read" on public.process_catalog for select to authenticated using(true);
drop policy if exists "process catalog write admin" on public.process_catalog;
create policy "process catalog write admin" on public.process_catalog for all to authenticated using((select private.is_admin())) with check((select private.is_admin()));
drop policy if exists "client scope read self or admin" on public.client_assessment_scopes;
create policy "client scope read self or admin" on public.client_assessment_scopes for select to authenticated using(owner_id=(select auth.uid()) or (select private.is_admin()));
drop policy if exists "client scope insert admin" on public.client_assessment_scopes;
create policy "client scope insert admin" on public.client_assessment_scopes for insert to authenticated with check((select private.is_admin()));
drop policy if exists "client scope update admin" on public.client_assessment_scopes;
create policy "client scope update admin" on public.client_assessment_scopes for update to authenticated using((select private.is_admin())) with check((select private.is_admin()));
drop policy if exists "questions insert admin" on public.question_bank;
create policy "questions insert admin" on public.question_bank for insert to authenticated with check((select private.is_admin()));

-- Restrict scope assignment to enabled domains and actual client accounts, including through API.
create or replace function private.validate_assessment_scope() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from unnest(new.domain_ids) d where not exists(
   select 1 from public.assessment_domains a where a.id=d and a.active)) then
   raise exception 'Scope contains an unknown or inactive assessment domain';
 end if;
 if cardinality(array(select distinct unnest(new.domain_ids)))<>cardinality(new.domain_ids) then
   raise exception 'Assessment domains must not be duplicated';
 end if;
 if not exists(select 1 from public.profiles p where p.id=new.owner_id and p.role='client') then
   raise exception 'Assessment scope can only be assigned to a client account';
 end if;
 new.updated_at=now();new.updated_by=auth.uid();return new;
end;
$$;
drop trigger if exists validate_tsg_scope on public.client_assessment_scopes;
create trigger validate_tsg_scope before insert or update on public.client_assessment_scopes
for each row execute function private.validate_assessment_scope();

-- Existing bank entries receive a provisional process mapping. Preserve administrator edits.
-- An explicit Needs Classification flag asks the consultant to validate each assignment.
update public.question_bank set content=content||jsonb_build_object(
 'processTypeId', case content->>'domain' when 'legal' then 'management' when 'operations' then 'operational' else 'support' end,
 'processCategoryId', case content->>'domain' when 'legal' then 'compliance-auditing' when 'finance' then 'finance-accounting' when 'operations' then 'service-delivery' when 'hr' then 'human-resources' else 'information-technology' end,
 'classificationNeedsReview', true)
where not (content ? 'processCategoryId');

-- On NEW client-created assessments, verify the chosen scope and frozen question IDs at the DB boundary.
-- Legacy assessments (already stored) are not rewritten; their historical snapshots remain valid.
create or replace function private.guard_new_assessment_scope() returns trigger
language plpgsql security definer set search_path='' as $$
declare expected text[]; got text[]; actual_questions integer;
begin
 if tg_op='UPDATE' then
   if new.data->'questionSnapshot' is distinct from old.data->'questionSnapshot'
      or new.data->'selectedDomains' is distinct from old.data->'selectedDomains' then
     if not private.is_admin() and current_setting('request.jwt.claim.role',true) <> 'service_role' then
       raise exception 'Assessment question scope cannot be modified after creation';
     end if;
   end if;
   return new;
 end if;
 if private.is_admin() or current_setting('request.jwt.claim.role',true)='service_role' then return new;end if;
 select s.domain_ids into expected from public.client_assessment_scopes s where s.owner_id=new.owner_id;
 if expected is null then
   select array_agg(id order by position,id) into expected from public.assessment_domains where active;
 end if;
 select array_agg(value order by value) into got
   from jsonb_array_elements_text(coalesce(new.data->'selectedDomains','[]'::jsonb)) value;
 if got is null or got<>array(select unnest(expected) order by 1) then
   raise exception 'Assessment areas do not match consultant configuration';
 end if;
 if jsonb_typeof(new.data->'questionSnapshot') <> 'array' then raise exception 'Question snapshot is required'; end if;
 select count(*) into actual_questions from jsonb_array_elements(new.data->'questionSnapshot') q;
 if actual_questions=0 then raise exception 'At least one question is required';end if;
 if exists(
   select 1 from jsonb_array_elements(new.data->'questionSnapshot') q
   where not ((q->>'domain')=any(expected)) or not exists(
     select 1 from public.question_bank b where b.id=q->>'id' and b.active
       and b.content->>'domain'=q->>'domain'
       and (case when new.data->>'type'='quick' then b.content->>'quickAssessment'='true'
                 else b.content->>'detailedAssessment'='true' end)
   )
 ) then raise exception 'Assessment contains a question outside its assigned scope';end if;
 -- A newly created assessment must use the full published selection, not a client-edited subset.
 if actual_questions <> (select count(*) from public.question_bank b
   where b.active and (b.content->>'domain')=any(expected)
   and (case when new.data->>'type'='quick' then b.content->>'quickAssessment'='true'
             else b.content->>'detailedAssessment'='true' end)) then
   raise exception 'Assessment snapshot is missing applicable questions';
 end if;
 if exists(select 1 from jsonb_array_elements(new.data->'questionSnapshot') q
   join public.question_bank b on b.id=q->>'id'
   where q is distinct from b.content) then
   raise exception 'Assessment question definitions must match the published question bank';
 end if;
 return new;
end;
$$;
drop trigger if exists guard_new_tsg_assessment_scope on public.assessments;
create trigger guard_new_tsg_assessment_scope before insert or update on public.assessments
for each row execute function private.guard_new_assessment_scope();

-- Clients should see only the active questions for their assigned domains, even through direct REST calls.
drop policy if exists "questions view signed in" on public.question_bank;
drop policy if exists "questions read assigned domains" on public.question_bank;
create policy "questions read assigned domains" on public.question_bank for select to authenticated
using((select private.is_admin()) or (
  active and exists(select 1 from public.assessment_domains d
    where d.id=content->>'domain' and d.active and (
      not exists(select 1 from public.client_assessment_scopes s where s.owner_id=(select auth.uid()))
      or exists(select 1 from public.client_assessment_scopes s
        where s.owner_id=(select auth.uid()) and d.id=any(s.domain_ids))
    ))
));

create or replace function private.validate_process_catalog() returns trigger
language plpgsql security definer set search_path='' as $$
declare parent_row public.process_catalog%rowtype;
begin
 if new.parent_id is not null then
   select * into parent_row from public.process_catalog where id=new.parent_id;
   if parent_row.id is null or parent_row.type_id<>new.type_id or parent_row.parent_id is not null then
     raise exception 'Subprocess parent must be a root process in the same process type';
   end if;
 end if;
 return new;
end;
$$;
drop trigger if exists validate_tsg_process_parent on public.process_catalog;
create trigger validate_tsg_process_parent before insert or update on public.process_catalog
for each row execute function private.validate_process_catalog();

create or replace function private.validate_question_classification() returns trigger
language plpgsql security definer set search_path='' as $$
declare q jsonb; process_row public.process_catalog%rowtype; sub_row public.process_catalog%rowtype;
begin
 q:=new.content;
 if not exists(select 1 from public.assessment_domains where id=q->>'domain' and active) then
   raise exception 'Unknown or inactive assessment domain';
 end if;
 if q ? 'processCategoryId' then
   select * into process_row from public.process_catalog where id=q->>'processCategoryId';
   if process_row.id is null or process_row.parent_id is not null or process_row.type_id<>q->>'processTypeId' then
     raise exception 'Process category must belong to the specified process type';
   end if;
   if q ? 'subprocessId' then
     select * into sub_row from public.process_catalog where id=q->>'subprocessId';
     if sub_row.id is null or sub_row.parent_id<>process_row.id then
       raise exception 'Subprocess must belong to the selected process category';
     end if;
   end if;
 elsif tg_op='INSERT' then
   raise exception 'New questions require a process category';
 end if;
 return new;
end;
$$;
drop trigger if exists validate_tsg_question_classification on public.question_bank;
create trigger validate_tsg_question_classification before insert or update on public.question_bank
for each row execute function private.validate_question_classification();
