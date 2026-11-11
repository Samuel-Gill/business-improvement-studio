-- TSG additive enhancements. Apply after all migrations through 20261021000000.
-- No existing rows, questions, snapshots, reports or notification records are rewritten.
BEGIN;

CREATE TABLE IF NOT EXISTS public.initial_consultations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_user_id uuid NOT NULL REFERENCES public.profiles(id),
  original_username text NOT NULL,
  original_client_name text NOT NULL,
  original_organization_name text NOT NULL DEFAULT '',
  industry text NOT NULL DEFAULT '',
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 200),
  consultation_date date NOT NULL,
  source_filename text NOT NULL CHECK(length(source_filename) BETWEEN 1 AND 255),
  source_worksheet text NOT NULL CHECK(length(source_worksheet) BETWEEN 1 AND 100),
  header_row integer NOT NULL CHECK(header_row BETWEEN 1 AND 50),
  column_mapping jsonb NOT NULL CHECK(jsonb_typeof(column_mapping)='object'),
  source_digest text NOT NULL,
  status text NOT NULL DEFAULT 'imported' CHECK(status IN ('imported','in_review','reviewed')),
  observations text NOT NULL DEFAULT '' CHECK(length(observations)<=20000),
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES public.profiles(id), reviewed_at timestamptz,
  revision integer NOT NULL DEFAULT 1,
  item_count integer NOT NULL CHECK(item_count BETWEEN 1 AND 2000),
  answered_count integer NOT NULL DEFAULT 0,
  reviewed_count integer NOT NULL DEFAULT 0,
  scored_count integer NOT NULL DEFAULT 0,
  average_score numeric,
  UNIQUE(client_user_id,source_digest)
);
CREATE INDEX IF NOT EXISTS tsg_consultations_client_date ON public.initial_consultations(client_user_id,consultation_date DESC);
CREATE INDEX IF NOT EXISTS tsg_consultations_status ON public.initial_consultations(status,created_at DESC);
CREATE TABLE IF NOT EXISTS public.initial_consultation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.initial_consultations(id),
  position integer NOT NULL CHECK(position BETWEEN 1 AND 2000),
  source_row integer NOT NULL CHECK(source_row BETWEEN 2 AND 2050),
  question_ref text NOT NULL DEFAULT '' CHECK(length(question_ref)<=200),
  question_text text NOT NULL CHECK(length(btrim(question_text))>0 AND length(question_text)<=32767),
  original_answer text NOT NULL DEFAULT '' CHECK(length(original_answer)<=32767),
  topic text NOT NULL DEFAULT '' CHECK(length(topic)<=1000),
  imported_notes text NOT NULL DEFAULT '' CHECK(length(imported_notes)<=32767),
  consultant_remarks text NOT NULL DEFAULT '' CHECK(length(consultant_remarks)<=20000),
  consultant_score smallint CHECK(consultant_score BETWEEN 1 AND 5),
  review_status text NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','reviewed')),
  reviewed_by uuid REFERENCES public.profiles(id), reviewed_at timestamptz,
  revision integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(consultation_id,position)
);
CREATE UNIQUE INDEX IF NOT EXISTS tsg_consultation_reference_unique
  ON public.initial_consultation_items(consultation_id,lower(btrim(question_ref))) WHERE btrim(question_ref)<>'';
CREATE TABLE IF NOT EXISTS public.initial_consultation_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  consultation_id uuid NOT NULL REFERENCES public.initial_consultations(id),
  item_id uuid REFERENCES public.initial_consultation_items(id),
  actor_id uuid NOT NULL REFERENCES public.profiles(id), changed_at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL, before_values jsonb, after_values jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS tsg_consultation_audit_order ON public.initial_consultation_audit(consultation_id,id);

ALTER TABLE public.initial_consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.initial_consultation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.initial_consultation_audit ENABLE ROW LEVEL SECURITY;
-- Authenticated users have SELECT only; mutations go through validated, atomic RPCs.
REVOKE ALL ON public.initial_consultations,public.initial_consultation_items,public.initial_consultation_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.initial_consultations,public.initial_consultation_items,public.initial_consultation_audit TO authenticated;
DROP POLICY IF EXISTS "consultations admin read" ON public.initial_consultations;
CREATE POLICY "consultations admin read" ON public.initial_consultations FOR SELECT TO authenticated USING((SELECT private.is_admin()));
DROP POLICY IF EXISTS "consultation items admin read" ON public.initial_consultation_items;
CREATE POLICY "consultation items admin read" ON public.initial_consultation_items FOR SELECT TO authenticated USING((SELECT private.is_admin()));
DROP POLICY IF EXISTS "consultation audit admin read" ON public.initial_consultation_audit;
CREATE POLICY "consultation audit admin read" ON public.initial_consultation_audit FOR SELECT TO authenticated USING((SELECT private.is_admin()));

CREATE OR REPLACE FUNCTION private.require_studio_admin() RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Active administrator access required' USING errcode='42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.require_studio_admin() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.find_consultation_clients(p_username text)
RETURNS TABLE(id uuid,username text,display_name text,organization_name text,industry text,is_active boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  PERFORM private.require_studio_admin();
  IF length(btrim(p_username)) NOT BETWEEN 2 AND 32 OR p_username !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'Search with 2–32 username characters';
  END IF;
  RETURN QUERY SELECT p.id,p.username,p.display_name,coalesce(o.data->>'organizationName',''),coalesce(o.data->>'industry',''),p.is_active
  FROM public.profiles p LEFT JOIN public.organization_profiles o ON o.owner_id=p.id
  WHERE p.role='client' AND p.username IS NOT NULL
    AND strpos(lower(p.username),lower(btrim(p_username)))>0
  ORDER BY (lower(p.username)=lower(btrim(p_username))) DESC,p.username LIMIT 25;
END;
$$;

CREATE OR REPLACE FUNCTION public.import_initial_consultation(
  p_import_id uuid,p_client_id uuid,p_username text,p_title text,p_consultation_date date,
  p_filename text,p_worksheet text,p_header_row integer,p_column_mapping jsonb,p_items jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  target public.profiles%rowtype; org jsonb; entry jsonb; n integer; digest text; result_id uuid; cols integer[];
BEGIN
  PERFORM private.require_studio_admin();
  -- Re-resolve the selected username under an admin-authorized transaction, never trust a browser ownership string.
  SELECT * INTO target FROM public.profiles WHERE id=p_client_id AND role='client' FOR SHARE;
  IF target.id IS NULL OR target.username IS NULL OR lower(target.username) IS DISTINCT FROM lower(btrim(p_username)) THEN
    RAISE EXCEPTION 'Client username no longer matches this account. Search again.' USING errcode='22023';
  END IF;
  IF NOT target.is_active THEN RAISE EXCEPTION 'Reactivate this client before importing a consultation'; END IF;
  IF p_import_id IS NULL OR p_consultation_date IS NULL OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 200
    OR p_filename IS NULL OR length(p_filename)>255 OR p_filename !~* '\.xlsx$'
    OR p_worksheet IS NULL OR length(btrim(p_worksheet)) NOT BETWEEN 1 AND 100
    OR p_header_row IS NULL OR p_header_row NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid consultation metadata' USING errcode='22023';
  END IF;
  IF jsonb_typeof(p_column_mapping) IS DISTINCT FROM 'object' OR NOT(p_column_mapping ? 'question_text') THEN
    RAISE EXCEPTION 'Map a question column' USING errcode='22023';
  END IF;
  FOR entry IN SELECT jsonb_build_object('key',key,'value',value) FROM jsonb_each(p_column_mapping) LOOP
    IF entry->>'key' NOT IN ('question_ref','question_text','original_answer','topic','imported_notes')
      OR jsonb_typeof(entry->'value') IS DISTINCT FROM 'number' OR (entry->>'value') !~ '^[0-9]+$'
      OR (entry->>'value')::integer NOT BETWEEN 0 AND 63 THEN
      RAISE EXCEPTION 'Invalid column mapping' USING errcode='22023';
    END IF;
  END LOOP;
  SELECT array_agg(value::text::integer) INTO cols FROM jsonb_each(p_column_mapping);
  IF cardinality(cols)<>(SELECT count(DISTINCT c) FROM unnest(cols) c) THEN RAISE EXCEPTION 'Map each column once'; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Questions must be a list'; END IF;
  n:=jsonb_array_length(p_items);
  IF n NOT BETWEEN 1 AND 2000 OR octet_length(p_items::text)>8388608 THEN RAISE EXCEPTION 'Import limit: 2,000 questions and 8 MiB of text'; END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
      OR jsonb_typeof(entry->'source_row') IS DISTINCT FROM 'number'
      OR coalesce(entry->>'source_row','') !~ '^[0-9]+$'
      OR (entry->>'source_row')::integer NOT BETWEEN p_header_row+1 AND 2050
      OR jsonb_typeof(entry->'question_text') IS DISTINCT FROM 'string'
      OR length(btrim(entry->>'question_text'))=0 OR length(entry->>'question_text')>32767
      OR jsonb_typeof(entry->'question_ref') IS DISTINCT FROM 'string' OR length(entry->>'question_ref')>200
      OR jsonb_typeof(entry->'original_answer') IS DISTINCT FROM 'string' OR length(entry->>'original_answer')>32767
      OR jsonb_typeof(entry->'topic') IS DISTINCT FROM 'string' OR length(entry->>'topic')>1000
      OR jsonb_typeof(entry->'imported_notes') IS DISTINCT FROM 'string' OR length(entry->>'imported_notes')>32767 THEN
      RAISE EXCEPTION 'Invalid question data at worksheet row %',entry->>'source_row' USING errcode='22023';
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) e WHERE btrim(e->>'question_ref')<>''
    GROUP BY lower(btrim(e->>'question_ref')) HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate question references'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) e GROUP BY e->>'source_row' HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate worksheet row'; END IF;
  SELECT data INTO org FROM public.organization_profiles WHERE owner_id=target.id;
  -- Content/date/worksheet deduplication is computed by the server. This digest is an idempotency key, not a security hash.
  digest:=md5(jsonb_build_object('items',p_items,'date',p_consultation_date,'worksheet',p_worksheet)::text);
  INSERT INTO public.initial_consultations(id,client_user_id,original_username,original_client_name,original_organization_name,
    industry,title,consultation_date,source_filename,source_worksheet,header_row,column_mapping,source_digest,created_by,item_count,answered_count)
  VALUES(p_import_id,target.id,target.username,target.display_name,coalesce(org->>'organizationName',''),coalesce(org->>'industry',''),
    btrim(p_title),p_consultation_date,p_filename,p_worksheet,p_header_row,p_column_mapping,digest,auth.uid(),n,
    (SELECT count(*) FROM jsonb_array_elements(p_items) e WHERE length(btrim(e->>'original_answer'))>0))
  ON CONFLICT DO NOTHING RETURNING id INTO result_id;
  IF result_id IS NULL THEN
    SELECT id INTO result_id FROM public.initial_consultations WHERE client_user_id=target.id AND source_digest=digest;
    IF result_id IS NULL THEN RAISE EXCEPTION 'Import request ID already used for another consultation'; END IF;
    RETURN result_id;
  END IF;
  INSERT INTO public.initial_consultation_items(consultation_id,position,source_row,question_ref,question_text,original_answer,topic,imported_notes)
    SELECT result_id,ordinality::integer,(e->>'source_row')::integer,e->>'question_ref',e->>'question_text',e->>'original_answer',e->>'topic',e->>'imported_notes'
    FROM jsonb_array_elements(p_items) WITH ORDINALITY AS row(e,ordinality);
  INSERT INTO public.initial_consultation_audit(consultation_id,actor_id,action,after_values)
    VALUES(result_id,auth.uid(),'import',jsonb_build_object('items',n,'username',target.username,'source_filename',p_filename));
  RETURN result_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_consultation_item(
  p_item_id uuid,p_expected_revision integer,p_remarks text,p_score smallint,p_reviewed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE before_item public.initial_consultation_items%rowtype; after_item public.initial_consultation_items%rowtype;
  parent public.initial_consultations%rowtype; parent_id uuid;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_remarks IS NULL OR length(p_remarks)>20000 OR p_reviewed IS NULL OR (p_score IS NOT NULL AND p_score NOT BETWEEN 1 AND 5) THEN
    RAISE EXCEPTION 'Remarks must be at most 20,000 characters and score must be blank or 1–5';
  END IF;
  SELECT consultation_id INTO parent_id FROM public.initial_consultation_items WHERE id=p_item_id;
  IF parent_id IS NULL THEN RAISE EXCEPTION 'Consultation item not found'; END IF;
  -- Always lock the parent first to serialize concurrent item and summary updates.
  SELECT * INTO parent FROM public.initial_consultations WHERE id=parent_id FOR UPDATE;
  SELECT * INTO before_item FROM public.initial_consultation_items WHERE id=p_item_id FOR UPDATE;
  IF p_expected_revision IS DISTINCT FROM before_item.revision THEN
    RAISE EXCEPTION 'This question was changed by another administrator. Reload before saving.' USING errcode='40001';
  END IF;
  UPDATE public.initial_consultation_items SET consultant_remarks=p_remarks,consultant_score=p_score,
    review_status=CASE WHEN p_reviewed THEN 'reviewed' ELSE 'pending' END,
    reviewed_by=CASE WHEN p_reviewed THEN auth.uid() END,reviewed_at=CASE WHEN p_reviewed THEN now() END,
    revision=revision+1,updated_at=now() WHERE id=p_item_id RETURNING * INTO after_item;
  UPDATE public.initial_consultations c SET status='in_review',reviewed_by=NULL,reviewed_at=NULL,
    updated_at=now(),revision=c.revision+1,reviewed_count=s.reviewed,scored_count=s.scored,average_score=s.average
  FROM (SELECT count(*) FILTER(WHERE review_status='reviewed') AS reviewed,count(consultant_score) AS scored,
    round(avg(consultant_score),2) AS average FROM public.initial_consultation_items WHERE consultation_id=parent_id) s
  WHERE c.id=parent_id RETURNING c.* INTO parent;
  INSERT INTO public.initial_consultation_audit(consultation_id,item_id,actor_id,action,before_values,after_values)
    VALUES(parent_id,p_item_id,auth.uid(),'item_review',to_jsonb(before_item),to_jsonb(after_item));
  RETURN jsonb_build_object('item',to_jsonb(after_item),'consultation',to_jsonb(parent));
END;
$$;

CREATE OR REPLACE FUNCTION public.save_consultation_review(
  p_consultation_id uuid,p_expected_revision integer,p_observations text,p_status text
) RETURNS public.initial_consultations LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE before_review public.initial_consultations%rowtype; result public.initial_consultations%rowtype;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_observations IS NULL OR length(p_observations)>20000 OR p_status IS NULL OR p_status NOT IN ('imported','in_review','reviewed') THEN
    RAISE EXCEPTION 'Invalid consultation review';
  END IF;
  SELECT * INTO before_review FROM public.initial_consultations WHERE id=p_consultation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Consultation not found'; END IF;
  IF p_expected_revision IS DISTINCT FROM before_review.revision THEN
    RAISE EXCEPTION 'This consultation changed. Reload before saving the summary.' USING errcode='40001';
  END IF;
  IF p_status='reviewed' AND before_review.reviewed_count<>before_review.item_count THEN
    RAISE EXCEPTION 'Review every question before marking the consultation Reviewed';
  END IF;
  UPDATE public.initial_consultations SET observations=p_observations,status=p_status,updated_at=now(),revision=revision+1,
    reviewed_by=CASE WHEN p_status='reviewed' THEN auth.uid() END,reviewed_at=CASE WHEN p_status='reviewed' THEN now() END
  WHERE id=p_consultation_id RETURNING * INTO result;
  INSERT INTO public.initial_consultation_audit(consultation_id,actor_id,action,before_values,after_values)
    VALUES(p_consultation_id,auth.uid(),'summary_review',to_jsonb(before_review),to_jsonb(result));
  RETURN result;
END;
$$;

-- Narrow, paged admin endpoint. Stable owner_id comes from the relational row, never user-submitted JSON.
-- Return only fields required for snapshot scoring and aggregate insights; exclude contact details/comments/EIN.
CREATE OR REPLACE FUNCTION public.admin_maturity_assessments(p_after uuid DEFAULT NULL,p_limit integer DEFAULT 250)
RETURNS TABLE(id uuid,owner_id uuid,account_active boolean,review_status text,data jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  PERFORM private.require_studio_admin();
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Page size must be 1–500'; END IF;
  RETURN QUERY SELECT a.id,a.owner_id,p.is_active,a.review_status,
    jsonb_build_object('id',a.id,'type',a.data->'type','stage','submitted','createdAt',a.data->'createdAt',
      'updatedAt',a.data->'updatedAt','submittedAt',a.data->'submittedAt','selectedDomains',a.data->'selectedDomains',
      'domainNames',a.data->'domainNames','questionBankVersion',a.data->'questionBankVersion','questionSnapshot',a.data->'questionSnapshot',
      'company',jsonb_build_object('organizationName',a.data->'company'->'organizationName','industry',a.data->'company'->'industry'),
      'answers',coalesce((SELECT jsonb_object_agg(ans.key,jsonb_build_object('value',ans.value->'value'))
        FROM jsonb_each(coalesce(a.data->'answers','{}'::jsonb)) ans),'{}'::jsonb))
  FROM public.assessments a JOIN public.profiles p ON p.id=a.owner_id
  WHERE a.stage='submitted' AND p.role='client' AND coalesce(a.data->>'isDemo','false')<>'true'
    AND (p_after IS NULL OR a.id>p_after)
  ORDER BY a.id LIMIT p_limit;
END;
$$;
CREATE INDEX IF NOT EXISTS tsg_maturity_submissions ON public.assessments(id) WHERE stage='submitted';

-- Keep legacy Quick rows readable/editable as drafts/submittable. Only NEW inserts require Detailed.
CREATE OR REPLACE FUNCTION private.enforce_new_business_assessment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF tg_op='INSERT' THEN
    IF new.data->>'type' IS DISTINCT FROM 'detailed' THEN RAISE EXCEPTION 'New assessments must use the full Business Assessment'; END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(new.data->'questionSnapshot') q GROUP BY q->>'id' HAVING count(*)>1) THEN
      RAISE EXCEPTION 'Assessment snapshot cannot contain duplicate question IDs';
    END IF;
  ELSIF new.data->>'type' IS DISTINCT FROM old.data->>'type' THEN
    RAISE EXCEPTION 'Historical assessment type cannot be changed';
  END IF;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION private.enforce_new_business_assessment() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS enforce_new_tsg_business_assessment ON public.assessments;
CREATE TRIGGER enforce_new_tsg_business_assessment BEFORE INSERT OR UPDATE OF data ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION private.enforce_new_business_assessment();

REVOKE ALL ON FUNCTION public.find_consultation_clients(text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.import_initial_consultation(uuid,uuid,text,text,date,text,text,integer,jsonb,jsonb) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.save_consultation_item(uuid,integer,text,smallint,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.save_consultation_review(uuid,integer,text,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.admin_maturity_assessments(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.find_consultation_clients(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_initial_consultation(uuid,uuid,text,text,date,text,text,integer,jsonb,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_consultation_item(uuid,integer,text,smallint,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_consultation_review(uuid,integer,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_maturity_assessments(uuid,integer) TO authenticated;
-- Preserve the existing archive implementation; remove only its obsolete Quick-bank prerequisite.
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

  -- New assessments use the full Business Assessment only. Retain at least one Detailed question.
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

COMMIT;
