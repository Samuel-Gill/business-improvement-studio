-- TSG: administrative archive/restore for custom assessment domains.
-- Applies after the corrected 20261015000000_guided_assessments.sql migration.
-- No data is changed merely by running this migration.
-- The privileged mutation is performed only when an administrator calls the RPC.

create or replace function public.archive_custom_assessment_domain(
  p_domain_id text,
  p_restore boolean default false
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target public.assessment_domains%rowtype;
  draft_row record;
  remaining_questions jsonb;
  remaining_domains jsonb;
  remaining_answers jsonb;
  new_data jsonb;
  removed_ids text[];
begin
  if (select auth.uid()) is null or not private.is_admin() then
    raise exception 'Only a TSG administrator can manage assessment areas' using errcode='42501';
  end if;
  if p_domain_id is null or p_domain_id = any(array['legal','finance','operations','hr','technology']) then
    raise exception 'Built-in assessment areas cannot be archived or restored' using errcode='22023';
  end if;

  select * into target from public.assessment_domains
    where id=p_domain_id for update;
  if not found then
    raise exception 'Unknown assessment area: %',p_domain_id using errcode='22023';
  end if;
  if p_restore then
    if not target.active then
      update public.assessment_domains set active=true where id=p_domain_id;
    end if;
    -- Restoring an area must not silently restore retired questions or client assignments.
    return;
  end if;
  if not target.active then return; end if;

  -- A client may not be left with an empty future assessment assignment.
  if exists(
    select 1 from public.client_assessment_scopes s
    where p_domain_id=any(s.domain_ids) and cardinality(s.domain_ids)=1
  ) then
    raise exception 'Some clients are assigned only this area. Assign an alternative area to them before archiving.' using errcode='23514';
  end if;

  -- Do not invalidate live question dependencies across areas.
  if exists (
    select 1 from public.question_bank dependent
    where dependent.active and dependent.content->>'domain' <> p_domain_id
      and exists (
        select 1
        from jsonb_array_elements(coalesce(dependent.content->'conditionalRules','[]'::jsonb)) as rule(item)
        join public.question_bank source on source.id=rule.item->>'questionId'
        where source.content->>'domain'=p_domain_id and source.active
      )
  ) then
    raise exception 'Another active question depends on a question in this area. Remove its conditional dependency first.' using errcode='23514';
  end if;

  -- The published bank must retain at least one quick and detailed question.
  if not exists (
    select 1 from public.question_bank q where q.active
      and q.content->>'domain'<>p_domain_id and q.content->>'quickAssessment'='true'
  ) or not exists (
    select 1 from public.question_bank q where q.active
      and q.content->>'domain'<>p_domain_id and q.content->>'detailedAssessment'='true'
  ) then
    raise exception 'Archiving this area would leave the question bank without quick or detailed questions.' using errcode='23514';
  end if;

  -- Existing drafts containing other questions can safely omit the archived area.
  -- Entire single-area drafts are intentionally preserved to avoid deleting all client work.
  for draft_row in
    select id,data from public.assessments
    where stage='draft' and coalesce(data->'selectedDomains','[]'::jsonb) ? p_domain_id
    for update
  loop
    select coalesce(jsonb_agg(q.item order by q.ordinality),'[]'::jsonb)
      into remaining_questions
    from jsonb_array_elements(coalesce(draft_row.data->'questionSnapshot','[]'::jsonb))
       with ordinality as q(item,ordinality)
    where q.item->>'domain'<>p_domain_id;

    select coalesce(jsonb_agg(d.item order by d.ordinality),'[]'::jsonb)
      into remaining_domains
    from jsonb_array_elements(coalesce(draft_row.data->'selectedDomains','[]'::jsonb))
       with ordinality as d(item,ordinality)
    where d.item #>> '{}' <> p_domain_id;

    if jsonb_array_length(remaining_questions)=0 or jsonb_array_length(remaining_domains)=0 then
      continue;
    end if;

    select coalesce(array_agg(q.item->>'id'),array[]::text[]) into removed_ids
    from jsonb_array_elements(coalesce(draft_row.data->'questionSnapshot','[]'::jsonb)) q(item)
    where q.item->>'domain'=p_domain_id;

    remaining_answers := coalesce(draft_row.data->'answers','{}'::jsonb) - removed_ids;
    new_data := draft_row.data || jsonb_build_object(
      'questionSnapshot',remaining_questions,
      'selectedDomains',remaining_domains,
      'answers',remaining_answers,
      'domainNames',coalesce(draft_row.data->'domainNames','{}'::jsonb) - p_domain_id,
      'updatedAt',now()
    );
    if draft_row.data->>'lastQuestionId'=any(removed_ids) then
      new_data:=new_data-'lastQuestionId';
    end if;
    update public.assessments set data=new_data,updated_at=now() where id=draft_row.id;
  end loop;

  update public.client_assessment_scopes
     set domain_ids=array_remove(domain_ids,p_domain_id)
   where p_domain_id=any(domain_ids);

  -- Retire questions BEFORE deactivating the domain: the existing question-bank
  -- validation trigger requires the domain to remain active during question updates.
  update public.question_bank set active=false
   where active and content->>'domain'=p_domain_id;

  update public.assessment_domains set active=false where id=p_domain_id;
end;
$$;

revoke all on function public.archive_custom_assessment_domain(text,boolean) from public,anon;
grant execute on function public.archive_custom_assessment_domain(text,boolean) to authenticated;
