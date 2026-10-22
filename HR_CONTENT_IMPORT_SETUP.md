# HR content import: architecture, decisions and installation

This patch adds all 367 questions from **HR Content.eml** to the latest supplied repository. It keeps older active and retired Question Bank entries and all saved client records. It adds one migration, a source fixture, a source-to-SQL verifier, read-only database checks, and regression tests. Existing application services, migrations, dependencies, access policies, scoring rules and Edge Functions are unchanged.

## Exact baseline and source

| Input | Identity |
| --- | --- |
| Repository ZIP | `business-improvement-studio 2.zip` |
| Repository HEAD | `54e57d2` — Customer Service Questions |
| ZIP SHA-256 | `449b28c5e0015aa53d5a91f4780c3113f4d82579d9da2e5885b69982818201d6` |
| Source | `HR Content.eml` |
| Source SHA-256 | `48cb43906021e19d515489ab9c4fb5062993874a78180172084eaf37a07f4f31` |
| Migration | `supabase/migrations/20261028000000_hr_content_questions.sql` |
| Import batch | `tsg-hr-content-20261021` |

The email contains its content in a table, rather than an attached spreadsheet. All 367 rows and all six source columns were independently compared between the HTML table, the plain-text MIME part, and the included fixture. Only whitespace is normalized: line breaks, repeated spaces and nonbreaking spaces become single spaces. Source grammar, terminology, capitalization and vendor wording are retained, including awkward strings such as `HRsolution`, `SAPinterface`, and `thePP`.

The email headers, addresses, signatures, repository environment files and credentials are excluded from the patch.

## Architecture findings

The React/TypeScript application loads Supabase's published `question_bank` for cloud assessments. The existing `hr` domain is labelled **People & Organization**. Domain assignments use stable IDs in `client_assessment_scopes`; the existing `integration` domain is independently assigned. Creating a new “Human Resource” domain would split that scope and break the intended relationship with existing HR records, so this patch reuses `hr`.

This follows the repository's existing cloud content-import workflow. The bundled offline/demo bank remains as supplied; the new content becomes available through Supabase after the migration and a bank refresh.

`process_catalog` holds root categories and one level of subprocesses/activities, associated with a process type. `master_data_objects` is a separate, admin-managed catalog linked to a domain and root category. New questions freeze category, subprocess and Data Object labels in their content. The admin question editor and its filters already support these fields. Existing database triggers validate the imported category relationships, Domain Elements and Data Object/domain/area/name matches; no trigger replacement is needed.

`createBusinessAssessment` copies published question definitions into `assessments.data.questionSnapshot`. The scorer, recommendations, PDF generator and maturity insights read those frozen definitions. The database scope guard checks the complete current published selection for new client assessments, but preserves saved drafts on update. Consequently, adding to the bank changes future questionnaires without injecting new required questions into saved drafts or recalculating old results from the live bank.

Both `readCloudBank` and `listCloudQuestions` already fetch deterministic pages of 500, ordered by position and ID. The import puts the bank above Supabase's usual 1,000-row response limit. Regression tests cover all pages, exact page boundaries, retired administrator rows and errors on later pages. The process and Data Object catalogs remain below 1,000 rows on this supplied baseline; their existing reads do not truncate this import.

Existing RLS still controls clients' assigned questions, saved assessments, report release and private report objects. No grants, policies, authentication code, report-release logic, notifications or consultation RPCs are changed.

## Content mapping and explicit assumptions

| Source section | Questions | Application mapping |
| --- | ---: | --- |
| Human Resource / Business Process | 172 | `hr` / Business Process; 35 root processes and 172 source subprocesses |
| Human Resource / Master Data | 184 | `hr` / Master Data; 20 root areas and 92 Data Objects, each with its original A/B questions |
| Integration / Integration | 11 | `integration` / Integration; Human Resource Interfaces category and 11 interface targets |

1. **Additive publication.** The user requested adding content. All existing HR questions remain in their current active/retired state, including the earlier 90-question HR workbook import and custom consultant entries. Overlapping subject matter is not treated as permission to replace or retire older questions.
2. **Stable source IDs.** `HRP-*`, `HRM-*-A/B` and `HRI-*` are question IDs and are retained exactly. Source gaps `HRP-16-05`, `HRP-31-05` and `HRP-32-05` stay absent. No replacement questions are invented.
3. **Separate taxonomy IDs.** New root/subprocess/object IDs use `tsg-hr-bp-*`, `tsg-hr-md-*` and `tsg-int-hr-*`. Older catalog IDs, labels and reviewed classifications are untouched. A matching display label does not authorize merging or overwriting an older catalog record.
4. **Integration follows the existing model.** Like the existing Sales/MM/Customer Service interface imports, the category is a source-specific Interfaces grouping. The source Business Process, such as Finance & Accounting, becomes the Integration Target (`subprocessName`). The source Sub Process, such as payroll journal posting/payables/reconciliations, is preserved as both the question description and target description. All original source columns also remain in the fixture.
5. **No inferred POPIT or target scores.** The source supplies neither. These fields are omitted and the questions are marked for classification review. Existing insights correctly show their POPIT as Unclassified until a consultant assigns it.
6. **Provisional process type.** The source supplies no legacy process-type mapping. New HR and interface categories use the existing Support type, reflecting enabling HR/interface work. This is an explicit implementation assumption, separate from POPIT, and can be reviewed by an administrator. Existing Management/Support classifications on old HR records are preserved.
7. **Existing maturity conventions.** New questions use the existing 1–5 maturity response, standard scoring, weight 1, required responses, optional comments and the existing Unknown/Not Applicable choices. They are included in Detailed/Business Assessments and excluded from legacy Quick Assessments, consistent with the recent content imports and current entry points. This does not change stored legacy Quick records.

This adds **356 questions to an HR assignment** and **11 to an Integration assignment**. Clients assigned both receive all 367 additions. An explicit HR-only scope does not automatically acquire Integration access. Existing assignments are not expanded. Future HR questionnaires are longer because the earlier questions remain published; the existing analytics questionnaire comparison logic distinguishes changed frozen questionnaires.

## Migration safeguards

- The entire import is transactional, including catalog inserts. A failure rolls back every addition.
- Catalog/bank write locks serialize position allocation during the import while ordinary reads remain available.
- Existing domains and Domain Element options must be present and compatible. An archived target domain causes a safe failure.
- A question ID belonging to a different import/source record causes a failure, rather than silent skipping or replacement.
- Conflicting category type/name/parent, subprocess parent/name, or Data Object domain/area/name causes a failure. Existing records are never modified to resolve the conflict.
- New questions append after the existing maximum position in source order. Existing positions are not renumbered.
- Rerunning preserves existing same-batch question rows exactly, including wording edits, custom positions and retired state. It inserts only missing source IDs. If an imported catalog definition was subsequently changed incompatibly, rerunning stops for review rather than overwriting that change.
- The SQL does not update/delete existing public rows, alter tables, replace functions or modify access policies. The patch does not edit earlier migrations.

## Apply and verify

Use a working copy of the supplied latest repository, with its normal Supabase connection. Keep the repository's current configuration out of shared patches. Test the database migration in staging before the production rollout.

From the repository root, using the actual downloaded patch path:

```bash
git apply --check /path/to/hr-content-54e57d2.patch
git apply /path/to/hr-content-54e57d2.patch
npm ci --no-audit --no-fund
node scripts/verify-hr-content-import.mjs
npm test -- --maxWorkers=2 --hookTimeout=60000
npm run typecheck
npm run build
git diff --check
```

The extended hook timeout gives the existing PostgreSQL test database time to initialize on slower machines. It does not skip tests. A local Node runtime with a functioning OS memory probe needs no special test preload.

Apply the database migrations through `20261027000000_customer_service_questions.sql` first. Then apply **only the new** `20261028000000_hr_content_questions.sql` using the repository's usual migration process, for example `supabase db push` against the intended linked project after checking pending migrations. Alternatively, run the complete new migration once in the Supabase SQL Editor as the database owner. Do not replay the initial migrations against a populated database. The `20261028` filename follows this repository's existing migration sequence; it is not a scheduled activation date.

`supabase/verification/verify_hr_content_questions.sql` contains read-only preflight and postflight checks. Before importing, retain the historical-row fingerprints from section 2. Run the same section after importing and compare counts and digests; perform that comparison without concurrent assessment/consultant writes, since legitimate writes also change fingerprints. Immediately after a fresh import, expect:

- 367 imported/active questions, 367 unique source IDs, zero POPIT assignments and zero source target ratings.
- HR / Business Process: 172 questions and 35 categories.
- HR / Master Data: 184 questions, 20 areas and 92 objects.
- Integration / Integration: 11 questions, one category and 11 targets.
- No broken Data Object relationships and no invented questions in the three source gaps.
- Unchanged older-row fingerprints. On a pristine copy of this exact ZIP, total bank rows increase from 775 to 1,142; a real database can include additional consultant records and retirements.

In staging, sign in as an administrator and inspect representative `HRP-01-01`, `HRM-001-A/B` and `HRI-01` records. Check the HR and Integration filters, resume an older draft, open a historical released report and create a new Business Assessment under the intended client scope. Refresh/reload signed-in sessions after migration so their in-memory bank is current. A stale new-draft snapshot is rejected by the existing database completeness guard and can be recreated after refresh; an already persisted draft retains its own questions.

No application behavior change or Edge Function redeployment is required for the import. Deploy the repository normally if keeping the new tests, source fixture and operational documentation in the deployed revision.

If import validation fails, retain the error, issue `ROLLBACK;` if using a SQL Editor session left in an aborted transaction, and inspect the named conflict. Do not delete older records to force the import. For a later withdrawal, retire only the new batch through the existing administrative workflow; historical snapshots/reports should remain available. No destructive rollback script is supplied.

## Verification performed

The patch is validated on the latest ZIP, rather than the earlier repository version. Baseline: 133 existing tests across 20 files, typecheck, production build and all five prior source-import verification scripts passed. New tests run the real SQL migrations in embedded PostgreSQL (PGlite), with the repository's auth/storage test stubs and authenticated roles.

The regression coverage includes every pre-existing public/auth/storage table row and RLS policy, retired and consultant-edited questions, legacy Quick and Detailed drafts, historical scores/recommendations, consultation data, report metadata/release access, ownership isolation, HR/Integration assignments, a complete client snapshot above 1,000 questions, all original source mappings, master-data relationships, maturity scoring/filters, PDF-generation smoke coverage, rerun preservation and transactional rollback for four collision classes. Source verification checks every SQL question row against the normalized original-source fixture.

Final clean-extraction verification: **149 tests passed across 22 test files**, including all 133 pre-existing tests. A fresh extraction of the supplied ZIP accepted `git apply --check`, the actual patch application and reverse-check. A fresh `npm ci`, all six import verifiers, typecheck, production build and whitespace checks passed. Build output retains the existing bundle-size and dependency-comment warnings.

This execution sandbox lacks the OS resident-memory probe used by the Vitest worker pool. Tests used an external Node preload that falls back to V8 heap counters only when that probe throws `ENOENT`; no test assertions or application code were disabled. That executor-only workaround is outside the patch and is unnecessary on a normal Node host. The existing consultation deletion suite also needed the documented 60-second setup timeout in this sandbox; its four tests all passed.

PGlite tests exercise PostgreSQL statements and permissions; they do not establish connectivity to your live Supabase project. Live sign-in, private PDF download, email delivery and browser layout need the staging checks above. No production database, stored PDF binary or outbound email was accessed or changed during preparation.
