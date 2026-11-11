-- Remove platform-specific language from the two imported assessment-area
-- descriptions. This is intentionally a forward-only metadata correction:
-- do not rewrite historical imports, assessment snapshots, question text,
-- answer content, audit history, or administrator-customized descriptions.
--
-- The exact-value predicates make this safe to run when an administrator has
-- already replaced either description with their own wording.
BEGIN;

UPDATE public.assessment_domains
SET description = 'Cross-module interfaces and data controls across operational and financial processes.'
WHERE id = 'integration'
  AND description = 'Cross-module and interface controls between SAP and operational/financial processes.';

UPDATE public.assessment_domains
SET description = 'Organizational change strategy, stakeholder alignment, readiness, communication, adoption and data governance.'
WHERE id = 'ocm'
  AND description = 'SAP organizational change strategy, stakeholders, readiness, communication, adoption and data governance.';

COMMIT;
