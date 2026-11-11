-- Administrator-only hard deletion of one initial consultation and all its child records.
-- Apply after 20261022000000_consultations_and_maturity_insights.sql.
-- Does not alter, delete or modify assessment, client, Question Bank, PDF or notification data.
BEGIN;

CREATE OR REPLACE FUNCTION public.delete_initial_consultation(
  p_consultation_id uuid, p_expected_revision integer
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE current_revision integer;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_consultation_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 1 THEN
    RAISE EXCEPTION 'Select a consultation and reload its current revision before deleting' USING errcode='22023';
  END IF;

  -- The same parent-row lock used by review RPCs serializes deletion with in-flight saves.
  SELECT revision INTO current_revision
  FROM public.initial_consultations
  WHERE id=p_consultation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consultation no longer exists. Refresh the list.' USING errcode='P0002';
  END IF;
  IF current_revision <> p_expected_revision THEN
    RAISE EXCEPTION 'This consultation was updated by another administrator. Reload before deleting.' USING errcode='40001';
  END IF;

  -- Delete in dependency order; all three operations commit or roll back together.
  DELETE FROM public.initial_consultation_audit WHERE consultation_id=p_consultation_id;
  DELETE FROM public.initial_consultation_items WHERE consultation_id=p_consultation_id;
  DELETE FROM public.initial_consultations WHERE id=p_consultation_id;

  -- Deleting the parent removes its (client_user_id, source_digest) unique key.
  -- Thus the exact same worksheet can be imported again for the same client.
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_initial_consultation(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_initial_consultation(uuid,integer) TO authenticated;

COMMIT;
