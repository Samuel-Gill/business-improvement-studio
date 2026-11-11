-- TSG: two globally reusable classification lists for all assessment domains.
-- Apply after 20261019000000_client_usernames.sql (or after guided assessments
-- if usernames are not yet installed). Historical answers/reports are NOT touched.
-- Existing process_types and process_catalog remain unchanged.

CREATE TABLE IF NOT EXISTS public.question_classification_options (
  kind text NOT NULL CHECK (kind IN ('domain_element','change_element')),
  id text NOT NULL CHECK (id ~ '^[a-z][a-z0-9-]{1,49}$'),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (kind,id)
);
-- Prevent duplicate options within a list, including different capitalization.
CREATE UNIQUE INDEX IF NOT EXISTS tsg_unique_question_classification_label
  ON public.question_classification_options(kind,lower(btrim(label)));

INSERT INTO public.question_classification_options(kind,id,label,description,position) VALUES
  ('domain_element','master-data','Master Data','Business reference data, records and definitions.',0),
  ('domain_element','business-process','Business Process','Workflows, activities, controls and handoffs.',1),
  ('domain_element','reporting','Reporting','Performance measures, management reports and insights.',2),
  ('change_element','people','People','Skills, roles, behaviors and change readiness.',0),
  ('change_element','organization','Organization','Structure, governance, ownership and culture.',1),
  ('change_element','process','Process','How work is designed, governed and improved.',2),
  ('change_element','information','Information','Data quality, access, understanding and usage.',3),
  ('change_element','technology','Technology','Systems, tools, integrations and automation.',4)
ON CONFLICT (kind,id) DO NOTHING;

ALTER TABLE public.question_classification_options ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.question_classification_options FROM anon,authenticated;
GRANT SELECT,INSERT ON public.question_classification_options TO authenticated;

DROP POLICY IF EXISTS "question classifications read admin" ON public.question_classification_options;
CREATE POLICY "question classifications read admin" ON public.question_classification_options
  FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
DROP POLICY IF EXISTS "question classifications insert admin" ON public.question_classification_options;
CREATE POLICY "question classifications insert admin" ON public.question_classification_options
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin()));

-- New questions must use both classifications; older question-bank JSON remains
-- readable and editable without forcing a destructive migration/reclassification.
-- Validate identifiers at the DB boundary, not only in the React form.
CREATE OR REPLACE FUNCTION private.validate_tsg_question_elements() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q jsonb;
BEGIN
  q:=new.content;
  IF tg_op='INSERT' AND (
    NULLIF(q->>'domainElementId','') IS NULL OR
    NULLIF(q->>'transformationElementId','') IS NULL
  ) THEN
    RAISE EXCEPTION 'New questions require a Domain Element and a Transformation / Change Element';
  END IF;
  IF q ? 'domainElementId' AND NULLIF(q->>'domainElementId','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.question_classification_options opt
    WHERE opt.kind='domain_element' AND opt.id=q->>'domainElementId'
  ) THEN
    RAISE EXCEPTION 'Unknown Domain Element';
  END IF;
  IF q ? 'transformationElementId' AND NULLIF(q->>'transformationElementId','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.question_classification_options opt
    WHERE opt.kind='change_element' AND opt.id=q->>'transformationElementId'
  ) THEN
    RAISE EXCEPTION 'Unknown Transformation / Change Element';
  END IF;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_tsg_question_elements() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS validate_tsg_question_elements ON public.question_bank;
CREATE TRIGGER validate_tsg_question_elements BEFORE INSERT OR UPDATE OF content
ON public.question_bank FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_question_elements();
