-- Read-only checks after 20261107000000_vendor_neutral_assessment_descriptions.sql.
-- This intentionally excludes question-bank text, source workbooks, existing
-- assessment snapshots and free-text answers, which must retain their history.

SELECT id, label, description
FROM public.assessment_domains
WHERE id IN ('integration', 'ocm')
ORDER BY id;

-- These counts should be zero on a pristine installation. If nonzero,
-- review administrator-edited descriptions rather than overwriting them.
SELECT 'assessment_domains.description' AS source, count(*) AS mentions
  FROM public.assessment_domains WHERE description ~* '\mSAP\M'
UNION ALL
SELECT 'process_types.description', count(*)
  FROM public.process_types WHERE description ~* '\mSAP\M'
UNION ALL
SELECT 'process_catalog.description_or_example', count(*)
  FROM public.process_catalog
  WHERE description ~* '\mSAP\M' OR example ~* '\mSAP\M'
UNION ALL
SELECT 'question_classification_options.description', count(*)
  FROM public.question_classification_options WHERE description ~* '\mSAP\M'
UNION ALL
SELECT 'master_data_objects.description', count(*)
  FROM public.master_data_objects WHERE description ~* '\mSAP\M';
