-- Archive legacy HR assessment questions after the 2026-10-21 HR Content import.
-- Source: HR Content.pdf, verified against the existing HR Content import IDs:
--   HRP (172 Business Process), HRM (184 Master Data), HRI (11 Integration).
-- This is a non-destructive question-bank change only. Never delete or rewrite
-- saved assessments (including drafts), answers, reports, or process catalogs.
-- All other assessment domains, including the PDF's Integration questions, stay intact.
-- Run after 20261028000000_hr_content_questions.sql.
BEGIN;

-- Serialize catalog changes with concurrent editor writes for a consistent selection.
LOCK TABLE public.question_bank IN SHARE ROW EXCLUSIVE MODE;

DO $verify_hr_content$
BEGIN
  -- Fail closed if the replacement was not fully imported. In particular, do NOT
  -- archive legacy questions while only a partial/new HR bank is available.
  IF (SELECT count(*) FROM public.question_bank
      WHERE content->>'importBatch'='tsg-hr-content-20261021'
        AND content->>'sourceRecordId'=id
        AND ((content->>'domain'='hr'
                 AND content->>'domainElementId'='business-process'
                 AND id ~ '^HRP-[0-9]{2}-[0-9]{2}$')
          OR (content->>'domain'='hr'
                 AND content->>'domainElementId'='master-data'
                 AND id ~ '^HRM-[0-9]{3}-[AB]$')
          OR (content->>'domain'='integration'
                 AND content->>'domainElementId'='integration'
                 AND id ~ '^HRI-[0-9]{2}$'))) <> 367
    OR (SELECT count(*) FROM public.question_bank
        WHERE content->>'importBatch'='tsg-hr-content-20261021'
          AND content->>'domain'='hr'
          AND content->>'domainElementId'='business-process') <> 172
    OR (SELECT count(*) FROM public.question_bank
        WHERE content->>'importBatch'='tsg-hr-content-20261021'
          AND content->>'domain'='hr'
          AND content->>'domainElementId'='master-data') <> 184
    OR (SELECT count(*) FROM public.question_bank
        WHERE content->>'importBatch'='tsg-hr-content-20261021'
          AND content->>'domain'='integration'
          AND content->>'domainElementId'='integration') <> 11
  THEN
    RAISE EXCEPTION 'HR Content import is incomplete or misclassified; old HR questions were NOT archived';
  END IF;

  -- Do not strand live conditional questions pointing at newly archived rows.
  -- Resolve any such rules in the Question Bank editor before retrying.
  IF EXISTS (
    SELECT 1 FROM public.question_bank dependent
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
        THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END
    ) AS rule(value)
    JOIN public.question_bank source ON source.id=rule.value->>'questionId'
    WHERE dependent.active AND source.active
      AND source.content->>'domain'='hr'
      AND source.content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021'
      AND NOT (dependent.content->>'domain'='hr'
          AND dependent.content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021')
  ) THEN
    RAISE EXCEPTION 'An active question depends on an older HR question; remove that conditional rule before archiving';
  END IF;
END;
$verify_hr_content$;

-- Retire all older HR questions, including the former HR workbook and any
-- original/custom legacy HR rows, but only when they are still active.
-- Keeping the rows allows admin review/restoration and historical references.
UPDATE public.question_bank
SET active=false, updated_at=now()
WHERE active
  AND content->>'domain'='hr'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-hr-content-20261021';

COMMIT;
