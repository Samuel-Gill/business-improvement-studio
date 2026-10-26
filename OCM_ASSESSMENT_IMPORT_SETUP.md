# SAP OCM — Organizational Change Management assessment domain

## Workbook interpretation

Source: `TSG_SAP_OCM_Assessment_Workbook.xlsx` (SHA-256 `36c527762f34dde45833cbc691b9761ef0b45d2831338b3ea6cf6a1de80bd46d`).
The workbook names the framework **Organizational Change Management**, abbreviated **OCM**.

Only two requested worksheets were imported:

| Source worksheet | Source rows | App classification | Source grouping |
|---|---:|---|---|
| `OCM Process Assessment` | 126 | Business Process | 18 OCM functional areas, each with 7 assessment objects |
| `OCM Data Assessment` | 75 | Master Data | 25 OCM data/governance objects, each with 3 control dimensions |
| **Total** | **201** | **New Organizational Change Management domain** | |

The original question IDs (`OCM-P001` through `OCM-P126`; `OCM-D001` through `OCM-D075`), wording, functional areas, assessment objects, data objects, and control dimensions are retained in `data/ocm_assessment_source.json` and the SQL migration. Source maturity inputs are blank and should remain unanswered in newly created assessments. Source criticality is **3** for every question, therefore `weight=3` with `sourceCriticality=3`. The answer control is the existing `maturity` response type (1–5, plus the application's permitted special responses). **No maturity scores or evidence were pre-populated.**

18 management process roots and their 126 named subprocesses model the process hierarchy. The 25 data objects live under the OCM Data and Governance process root. `Management` is a **provisional** process type selected because the workbook does not designate one of the application's existing process types; `classificationNeedsReview=true` makes that decision visible for administrator review.

Nine distributed Process questions are flagged for the app's legacy Quick mode, so an OCM-only Quick assignment is not empty. The full **201** are included in detailed assessments. This quick subset is a product compatibility choice, **not a workbook-defined short form**, and should be reviewed by the assessment owner.

Other workbook sheets (Executive Dashboard, Stakeholder Assessment, Change Impact Assessment, Organizational Readiness, Training and Adoption, Risk and Mitigation, KPI and Performance, Recommendations, Assessment Configuration) are **not imported** as question-bank questions.

## Apply and verify

1. Back up Supabase database and keep a Git checkpoint before deployment. Prefer local Supabase or staging for initial verification.
2. Apply the downloaded `.patch` using `git apply --check ...` then `git apply ...` from your Git repo root.
3. Confirm your previously deployed migrations and apply **only the new** `supabase/migrations/20261104000000_import_ocm_assessment.sql`, after prior migrations (including Legal & Compliance if installed). Do not replay schema-reset scripts on a populated project. If using `supabase db push`, inspect `supabase migration list` and `supabase db push --dry-run` first.
4. Run the **read-only** queries from `supabase/verification/verify_ocm_assessment.sql` in Supabase SQL Editor. Expect 126 Process and 75 Data questions with 18 areas, 126 subprocesses and 25 data objects.
5. Open **Admin Workspace → Clients** and explicitly assign the new **Organizational Change Management** area to the intended test client. The import does not modify existing assignments.
6. Create a **new** detailed test assessment: verify 201 questions, Process and Master Data filters, first/last question, autosave, review and final submission. Test Quick mode separately if needed (9 questions). Existing saved assessments should remain unchanged.
7. Confirm new OCM questions in the admin Question Bank and review the provisional process classifications.

The domain label is fetched from the assessment_domains table in cloud mode; this patch intentionally does not modify either the pre-security or post-security type modules, so it applies across both code baselines. Old fallback-only displays that do not consult database labels may abbreviate it as `ocm`. No Edge Function redeploy is needed solely for this question-bank import. No live project was modified by preparing the patch. Existing company assessments, HR, Finance, Legal, other domains, reports, and assignments are not updated by the import.

## Safety and recovery

The migration runs in one PostgreSQL transaction; collision validation aborts it without committing a partial question bank. It is idempotent: rerunning it does not duplicate questions or reactivate items an administrator has retired. It will **refuse to reuse** `ocm`, question IDs, catalog IDs, or data-object IDs if they conflict with existing unrelated records.

The new domain is treated as an **administrator-managed custom category** by the existing archive/delete RPCs (the original five built-in categories remain protected). Archiving or permanently deleting OCM later is a separate, intentional admin action; it is not performed by this migration.

If you have started assigning OCM after deployment, reverting frontend code **does not remove OCM data**. Prefer a corrective forward migration after identifying the issue. Do not delete existing assessments or stored reports. New assessment scope uses a saved question snapshot, so future catalog changes do not rewrite past answers.

## Development checks

Run `npm run typecheck`, `npm test`, and `npm run build` in a compatible local Node environment. The import regression test is `src/tests/ocmAssessmentImport.test.ts`. Verify question-bank migration behavior locally before applying to the hosted project.
