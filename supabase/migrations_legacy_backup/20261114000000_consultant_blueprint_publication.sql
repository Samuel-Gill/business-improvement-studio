-- Consultant-reviewed blueprint edits and published PDF revisions.
-- Assessment answers, question snapshots and scores remain untouched.
CREATE TABLE IF NOT EXISTS public.assessment_blueprint_edits (
  assessment_id uuid PRIMARY KEY REFERENCES public.assessments(id) ON DELETE CASCADE,
  edits jsonb NOT NULL DEFAULT '{}'::jsonb CHECK(jsonb_typeof(edits)='object'),
  revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.assessment_blueprint_edit_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  recommendation_id text NOT NULL,
  previous_edit jsonb,
  new_edit jsonb NOT NULL,
  edited_by uuid NOT NULL REFERENCES auth.users(id),
  edited_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS blueprint_edit_history_assessment_idx ON public.assessment_blueprint_edit_history(assessment_id,revision);
ALTER TABLE public.assessment_blueprint_edits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_blueprint_edit_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assessment_blueprint_edits, public.assessment_blueprint_edit_history FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.assessment_blueprint_edits,public.assessment_blueprint_edit_history TO authenticated;
DROP POLICY IF EXISTS "blueprint edits admin or released owner" ON public.assessment_blueprint_edits;
CREATE POLICY "blueprint edits admin or released owner" ON public.assessment_blueprint_edits FOR SELECT TO authenticated
USING((SELECT private.is_admin()) OR ((SELECT private.account_active()) AND EXISTS(
  SELECT 1 FROM public.assessments a WHERE a.id=assessment_id AND a.owner_id=(SELECT auth.uid())
  AND a.stage='submitted' AND a.review_status='ready')));
DROP POLICY IF EXISTS "blueprint audit admin only" ON public.assessment_blueprint_edit_history;
CREATE POLICY "blueprint audit admin only" ON public.assessment_blueprint_edit_history FOR SELECT TO authenticated
USING((SELECT private.is_admin()));
-- Only server-side report publication can set these fields; clients cannot write reports.
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS blueprint_revision integer NOT NULL DEFAULT -1;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS consultant_reviewed_pdf boolean NOT NULL DEFAULT false;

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
     p_edit->>'status' NOT IN ('Proposed','In progress','Done') THEN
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

-- Serialize report indexing with release and refuse replacement of any
-- already-released official PDF (including delayed requests from old clients).
CREATE OR REPLACE FUNCTION private.guard_reviewed_report_index() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessments%ROWTYPE;
BEGIN
  SELECT * INTO a FROM public.assessments WHERE id=NEW.assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' OR a.owner_id<>NEW.owner_id THEN
    RAISE EXCEPTION 'Report must belong to a submitted assessment';END IF;
  IF a.review_status='ready' THEN
    RAISE EXCEPTION 'Withdraw release before replacing a published report';END IF;
  IF TG_OP='UPDATE' AND OLD.assessment_id<>NEW.assessment_id THEN
    RAISE EXCEPTION 'The report assessment identity cannot be changed';END IF;
  RETURN NEW;
END;$$;
DROP TRIGGER IF EXISTS guard_reviewed_report_index ON public.reports;
CREATE TRIGGER guard_reviewed_report_index BEFORE INSERT OR UPDATE ON public.reports
FOR EACH ROW EXECUTE FUNCTION private.guard_reviewed_report_index();

-- Release must fail closed if the stored PDF was created before the latest edits.
-- Old already-released reports are not changed; withdrawing and re-releasing
-- regenerates them under the new publication flow.
CREATE OR REPLACE FUNCTION public.set_assessment_review_status(p_assessment_id uuid,p_ready boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a public.assessments%ROWTYPE; current_revision integer;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'Only TSG administrators can release findings' USING ERRCODE='42501';END IF;
  SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' THEN RAISE EXCEPTION 'Only submitted assessments can be released';END IF;
  IF p_ready THEN
    SELECT COALESCE((SELECT revision FROM public.assessment_blueprint_edits WHERE assessment_id=p_assessment_id),0)
      INTO current_revision;
    IF NOT EXISTS(SELECT 1 FROM public.reports r WHERE r.assessment_id=p_assessment_id
        AND r.consultant_reviewed_pdf AND r.blueprint_revision=current_revision) THEN
      RAISE EXCEPTION 'A current consultant-reviewed PDF must be stored before release';END IF;
  END IF;
  UPDATE public.assessments SET review_status=CASE WHEN p_ready THEN 'ready' ELSE 'pending' END,
     review_released_at=CASE WHEN p_ready THEN now() ELSE null END,
     review_released_by=CASE WHEN p_ready THEN auth.uid() ELSE null END
    WHERE id=p_assessment_id;
END;$$;
REVOKE ALL ON FUNCTION public.set_assessment_review_status(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_assessment_review_status(uuid,boolean) TO authenticated;
