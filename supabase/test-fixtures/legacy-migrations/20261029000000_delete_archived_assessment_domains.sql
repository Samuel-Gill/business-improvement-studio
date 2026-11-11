-- Permanently remove an archived custom assessment domain and its retired catalog rows.
-- Assessment snapshots (including older drafts), answers, reports and deliveries are immutable
-- historical records and are deliberately NOT deleted or rewritten by this operation.
BEGIN;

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

  IF p_domain_id IS NULL OR p_domain_id = ANY(ARRAY['legal','finance','operations','hr','technology']) THEN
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

-- A privileged RPC, not direct DELETE privileges on taxonomy or question tables.
REVOKE ALL ON FUNCTION public.delete_archived_assessment_domain(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_archived_assessment_domain(text) TO authenticated;

COMMIT;
