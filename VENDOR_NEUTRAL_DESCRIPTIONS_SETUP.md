# Vendor-neutral assessment descriptions

## Scope of the audit

The application source, existing SQL imports, JSON fixtures, documentation,
static report PDF, and available report-generation code were checked for
platform-specific terminology. No hardcoded vendor name was found in the
current React page text or PDF rendering templates. Two domain-description
strings were identified in the migration history: Integration and
Organizational Change Management (OCM).

## Changes

- `20261107000000_vendor_neutral_assessment_descriptions.sql` replaces those
  **two original descriptions** if they still match the imported values.
  Administrator-customized descriptions are never overwritten.
- Historical import migration files and source fixtures are left intact. They
  are needed to reproduce or audit existing database installations.
- **Questions are explicitly excluded** from this cleanup. Archived questions
  and frozen historical assessment snapshots may still contain original
  vendor-specific wording. Generated PDFs containing those question texts
  will also retain the historical wording. No report template hardcodes a
  vendor name.
- Older setup guides are adjusted to avoid platform-specific language in
  their general explanations. The original source citations remain available
  in Git history.
- No frontend logic, PDF rendering, scoring, permissions, notification,
  question bank, answer or report storage changes are made.

## Apply and verify

From the repository root:

```bash
git apply --check vendor-neutral-assessment-descriptions.patch
git apply vendor-neutral-assessment-descriptions.patch
npm run typecheck
npm test
```

Back up the target database and apply only the new migration (do not rerun
previously deployed imports). Then run the **read-only** query file:

`supabase/verification/verify_vendor_neutral_assessment_descriptions.sql`

If the OCM import has not been deployed yet, the update safely affects zero
rows for that domain; ensure the later OCM import is deployed **before** this
migration to receive the updated description. The migration is named after
the current known import sequence for that reason.

When verifying the browser, check the Integration and OCM area descriptions in
Admin → Questions and assessment selection. Run a new PDF generation test to
confirm the report continues to render normally. Pre-existing PDFs in Storage
are immutable records and are not rewritten.

If the verification query detects any remaining mentions in other catalog
metadata, review those individual administrator-edited records before
changing them; the migration intentionally avoids replacing custom text.
