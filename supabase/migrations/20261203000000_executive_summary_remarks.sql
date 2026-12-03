-- Forward-only migration: recommendation statuses and consultant remarks.
-- Apply to staging and production after the clean baseline. Never rewrite the baseline.
-- Keep submitted answers unchanged and reuse the existing publication revision lock.
BEGIN;
ALTER TABLE public.assessment_blueprint_edits
  ADD COLUMN executive_summary_remarks text NOT NULL DEFAULT ''
  CHECK (char_length(executive_summary_remarks)<=4000);

CREATE OR REPLACE FUNCTION public.save_assessment_blueprint_edit(
  p_assessment_id uuid, p_recommendation_id text, p_edit jsonb, p_expected_revision integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessments%ROWTYPE; current_edits jsonb; current_revision integer;
  old_edit jsonb; next_edit jsonb; next_revision integer;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'Only TSG administrators can edit consultant recommendations' USING ERRCODE='42501';END IF;
  SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' THEN RAISE EXCEPTION 'A submitted assessment is required';END IF;
  IF a.review_status='ready' THEN RAISE EXCEPTION 'Withdraw the report release before editing the blueprint';END IF;
  IF p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Blueprint version is required';END IF;
  IF p_recommendation_id IS NULL OR length(p_recommendation_id)>140 OR
     p_recommendation_id !~ '^rec-[A-Za-z0-9._-]+$' OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(COALESCE(a.data->'questionSnapshot','[]'::jsonb)) q
       WHERE 'rec-'||(q->>'id')=p_recommendation_id
     ) THEN RAISE EXCEPTION 'Unknown recommendation for this assessment';END IF;
  IF p_edit IS NULL OR jsonb_typeof(p_edit)<>'object' OR
     (SELECT count(*) FROM jsonb_object_keys(p_edit))<>4 OR
     EXISTS(SELECT 1 FROM jsonb_object_keys(p_edit) k WHERE k NOT IN ('action','suggestedOwner','timeframe','status')) OR
     jsonb_typeof(p_edit->'action')<>'string' OR jsonb_typeof(p_edit->'suggestedOwner')<>'string' OR
     jsonb_typeof(p_edit->'timeframe')<>'string' OR jsonb_typeof(p_edit->'status')<>'string' OR
     length(trim(p_edit->>'action'))<1 OR length(p_edit->>'action')>1200 OR
     length(p_edit->>'suggestedOwner')>100 OR
     p_edit->>'timeframe' NOT IN ('0–30 days','31–60 days','61–90 days','Longer term') OR
     p_edit->>'status' NOT IN ('Proposed','In progress','Done','To be Reviewed','Completed') THEN
    RAISE EXCEPTION 'Only valid action, owner, timeframe and status edits are allowed';END IF;
  SELECT edits,revision INTO current_edits,current_revision FROM public.assessment_blueprint_edits
    WHERE assessment_id=p_assessment_id FOR UPDATE;
  current_edits:=COALESCE(current_edits,'{}'::jsonb);current_revision:=COALESCE(current_revision,0);
  IF current_revision<>p_expected_revision THEN RAISE EXCEPTION 'Blueprint was updated elsewhere; refresh before saving';END IF;
  old_edit:=current_edits->p_recommendation_id;
  next_edit:=jsonb_build_object('action',trim(p_edit->>'action'),'suggestedOwner',p_edit->>'suggestedOwner',
    'timeframe',p_edit->>'timeframe','status',p_edit->>'status');
  IF old_edit=next_edit THEN RETURN current_revision;END IF;
  next_revision:=current_revision+1;
  INSERT INTO public.assessment_blueprint_edits(assessment_id,edits,revision,updated_by,updated_at)
    VALUES(p_assessment_id,jsonb_set(current_edits,ARRAY[p_recommendation_id],next_edit,true),next_revision,auth.uid(),now())
    ON CONFLICT(assessment_id) DO UPDATE SET edits=EXCLUDED.edits,revision=EXCLUDED.revision,
      updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at;
  INSERT INTO public.assessment_blueprint_edit_history(assessment_id,revision,recommendation_id,previous_edit,new_edit,edited_by)
    VALUES(p_assessment_id,next_revision,p_recommendation_id,old_edit,next_edit,auth.uid());
  RETURN next_revision;
END;$$;
REVOKE ALL ON FUNCTION public.save_assessment_blueprint_edit(uuid,text,jsonb,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_assessment_blueprint_edit(uuid,text,jsonb,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_assessment_executive_summary_remarks(
  p_assessment_id uuid, p_remarks text, p_expected_revision integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessments%ROWTYPE; old_remarks text; current_revision integer;
  next_remarks text; next_revision integer;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'Only TSG administrators can edit Executive Summary remarks' USING ERRCODE='42501';
  END IF;
  -- Same parent-row lock as action edits, report indexing and release.
  SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' THEN RAISE EXCEPTION 'A submitted assessment is required'; END IF;
  IF a.review_status='ready' THEN RAISE EXCEPTION 'Withdraw the report release before editing Executive Summary remarks'; END IF;
  IF p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Consultant review version is required'; END IF;
  IF p_remarks IS NULL OR char_length(p_remarks)>4000 THEN RAISE EXCEPTION 'Executive Summary remarks must be 4000 characters or fewer'; END IF;
  -- Keep the supplied text (including line breaks) without modifying assessment data.
  next_remarks:=p_remarks;
  SELECT executive_summary_remarks,revision INTO old_remarks,current_revision
    FROM public.assessment_blueprint_edits WHERE assessment_id=p_assessment_id FOR UPDATE;
  old_remarks:=COALESCE(old_remarks,''); current_revision:=COALESCE(current_revision,0);
  IF current_revision<>p_expected_revision THEN RAISE EXCEPTION 'Consultant review was updated elsewhere; refresh before saving'; END IF;
  IF old_remarks=next_remarks THEN RETURN current_revision; END IF;
  next_revision:=current_revision+1;
  INSERT INTO public.assessment_blueprint_edits(assessment_id,executive_summary_remarks,revision,updated_by,updated_at)
    VALUES(p_assessment_id,next_remarks,next_revision,auth.uid(),now())
    ON CONFLICT(assessment_id) DO UPDATE SET executive_summary_remarks=EXCLUDED.executive_summary_remarks,
      revision=EXCLUDED.revision,updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at;
  INSERT INTO public.assessment_blueprint_edit_history(assessment_id,revision,recommendation_id,previous_edit,new_edit,edited_by)
    VALUES(p_assessment_id,next_revision,'executive-summary',jsonb_build_object('remarks',old_remarks),
      jsonb_build_object('remarks',next_remarks),auth.uid());
  RETURN next_revision;
END;$$;
REVOKE ALL ON FUNCTION public.save_assessment_executive_summary_remarks(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_assessment_executive_summary_remarks(uuid,text,integer) TO authenticated;

-- Existing SELECT/RLS rules already protect this new column: active TSG admins,
-- or the assessment owner only after findings are released. No new table-write grants.
-- Existing report publication compares blueprint_revision with the shared revision,
-- so a previously generated PDF cannot be released after any change to these remarks.
COMMIT;
