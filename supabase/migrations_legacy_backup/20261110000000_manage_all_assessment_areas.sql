-- Allow administrators to archive/restore all areas, including original built-in domains.
-- Permanent deletion is explicitly allowed for retired legacy Operations & Process,
-- as well as custom areas. Legal, Finance, HR, and Technical are not deletable.
-- Existing data is not modified by applying this migration: changes happen only on
-- an admin-authorized RPC call. Assessment snapshots and reports remain intact.
-- Apply after 20261109000000_archive_legacy_operations_domain.sql.
BEGIN;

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
  if p_domain_id is null or btrim(p_domain_id) = '' then
    raise exception 'Choose an assessment area to archive or restore' using errcode='22023';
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
    -- This also applies to legacy Operations; re-publish its questions deliberately.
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

  -- Prevent archiving the final published Business Assessment questions.
  if not exists (
    select 1 from public.question_bank q where q.active
      and q.content->>'domain'<>p_domain_id and q.content->>'detailedAssessment'='true'
  ) then
    raise exception 'Archiving this area would leave the Business Assessment without questions.' using errcode='23514';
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


-- Archive RPC is invoker-scoped and checks the active administrator role.
REVOKE ALL ON FUNCTION public.archive_custom_assessment_domain(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.archive_custom_assessment_domain(text,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_archived_assessment_domain(p_domain_id text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  target public.assessment_domains%rowtype;
  question_count integer;
  object_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Only an active administrator can permanently delete assessment areas' USING ERRCODE='42501';
  END IF;

  IF p_domain_id IS NULL OR btrim(p_domain_id) = '' OR p_domain_id = ANY(ARRAY['legal','finance','hr','technology']) THEN
    RAISE EXCEPTION 'Built-in assessment areas cannot be deleted' USING ERRCODE='22023';
  END IF;

  SELECT * INTO target FROM public.assessment_domains WHERE id=p_domain_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment area no longer exists. Refresh and try again.' USING ERRCODE='22023';
  END IF;
  IF target.active THEN
    RAISE EXCEPTION 'Archive this assessment area before permanently deleting it.' USING ERRCODE='23514';
  END IF;

  -- A deleted domain must not leave future assignments malformed. Ordinarily this was
  -- cleaned by archive_custom_assessment_domain, but verify even for legacy rows.
  IF EXISTS (
    SELECT 1 FROM public.client_assessment_scopes
    WHERE p_domain_id=ANY(domain_ids) AND cardinality(domain_ids)=1
  ) THEN
    RAISE EXCEPTION 'A client has only this area assigned. Assign another area first.' USING ERRCODE='23514';
  END IF;

  -- Do not silently break conditional logic in another domain, even for retired questions
  -- that could later be restored. The admin must first remove those references.
  IF EXISTS (
    SELECT 1 FROM public.question_bank dependent
    WHERE dependent.content->>'domain' IS DISTINCT FROM p_domain_id
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
            THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END
        ) AS rule(item)
        JOIN public.question_bank source ON source.id=rule.item->>'questionId'
        WHERE source.content->>'domain'=p_domain_id
      )
  ) THEN
    RAISE EXCEPTION 'Another question references a question in this area. Remove its conditional dependency before deleting.' USING ERRCODE='23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.question_bank WHERE active AND content->>'domain'=p_domain_id) THEN
    RAISE EXCEPTION 'Active questions remain in this area. Archive it again before deleting.' USING ERRCODE='23514';
  END IF;

  -- The Data Object catalog has a real foreign key to assessment_domains. Also guard
  -- against references from any questions outside this domain before removing objects.
  IF EXISTS (
    SELECT 1 FROM public.question_bank q
    JOIN public.master_data_objects obj ON obj.id=q.content->>'dataObjectId'
    WHERE obj.domain_id=p_domain_id AND q.content->>'domain' IS DISTINCT FROM p_domain_id
  ) THEN
    RAISE EXCEPTION 'Another area uses a Data Object belonging to this area. Remove the reference first.' USING ERRCODE='23514';
  END IF;

  SELECT count(*)::integer INTO question_count FROM public.question_bank
    WHERE content->>'domain'=p_domain_id;
  SELECT count(*)::integer INTO object_count FROM public.master_data_objects
    WHERE domain_id=p_domain_id;

  UPDATE public.client_assessment_scopes
    SET domain_ids=array_remove(domain_ids,p_domain_id)
    WHERE p_domain_id=ANY(domain_ids);

  DELETE FROM public.question_bank WHERE content->>'domain'=p_domain_id;
  DELETE FROM public.master_data_objects WHERE domain_id=p_domain_id;
  -- Process types and process categories are shared between domains; never cascade them.
  DELETE FROM public.assessment_domains WHERE id=p_domain_id;

  RETURN jsonb_build_object('deletedQuestions',question_count,'deletedDataObjects',object_count);
END;
$$;


-- Delete RPC is a privileged, transaction-atomic operation with explicit admin
-- authorization. Never grant direct DELETE on the catalog to clients.
REVOKE ALL ON FUNCTION public.delete_archived_assessment_domain(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_archived_assessment_domain(text) TO authenticated;

COMMIT;
