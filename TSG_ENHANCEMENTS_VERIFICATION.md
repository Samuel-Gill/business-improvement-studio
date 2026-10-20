# TSG Studio enhancement verification and change summary

## Exact source baseline

- Input: `business-improvement-studio(3).zip` supplied in this conversation.
- SHA-256: `ade98e629c7eedff8c84a1d4be92154e4777fceed7695502723076fdd3fc2cb5`.
- Uploaded Git working tree: clean at `91f4d1b` (`updated HR questions`). Work was performed in a separate extraction; the original archive was not modified.
- Package manifest major versions match the brief. The authoritative original lockfile actually resolves React **19.3.0**, TypeScript **5.9.3**, Vite **7.3.7**, React Router **7.18.4**, Zustand **5.0.15**, Supabase JS **2.117.3**, Recharts **3.10.1** and Vitest **3.2.7**. Existing resolved application versions were preserved.

## Architectural findings

Routing is in `src/main.tsx`, not `src/App.tsx`. `AuthProvider` verifies the Supabase user, profile role and active flag. `private.is_admin()` already incorporates active-account checks. Existing saved records freeze their question snapshots and domain labels in JSON; production question definitions and the HR import live in Supabase migrations rather than being inferred from the smaller local demo bank.

The store persists a new draft immediately to establish its ID, serializes cloud saves, and separately debounces answer/position changes. Existing logo navigation already flushes pending saves. This mechanism was retained; answered-only visibility is applied in the shared draft selector and client directory rather than deleting records or delaying identity creation.

`analyzeAssessment` weights questions within domains and domains within an assessment. `scoreQuestion` excludes uncertain, informational and unsupported scoring responses. Both services were reused without changes. Cloud question-bank version strings contain creation timestamps, so questionnaire comparability uses the actual frozen definitions instead.

Existing assessment reads page in batches of 500. The new, narrower analytics RPC independently uses a 250-row UUID cursor and server-derived owner/release/account metadata. Consultations use separate relational tables and never participate in assessment scoring or client findings.

## Executed verification

The final patch was checked against one fresh source extraction, then applied normally to another fresh extraction of the exact ZIP. The applied copy underwent fresh dependency installation and the checks below. No forced application, rejects or zero-context options were used.

| Check | Result |
| --- | --- |
| `git apply --check TSG_Studio_Initial_Consultation_Maturity_Analytics_Assessment_Updates.patch` on a clean ZIP extraction | Passed |
| Actual `git apply` on a second clean extraction | Passed |
| Fresh `npm ci` in the applied copy | Passed |
| `npm run typecheck` | Passed |
| `npm test -- --maxWorkers=2` with the executor-only memory-probe preload described below | **118 tests passed in 17 files** |
| `npm run build` | Passed |
| `git diff --check` | Passed |
| Patched file bytes compared with the implementation extraction | Matched |
| Preservation audit against the original ZIP | **30 protected files unchanged byte-for-byte** |

The preservation audit covers authentication/login, username conversion, Organization Profile validation, the store/save queues, guided questions and submission page, scoring/recommendations/PDF/email services, local question/process/demo data, QuestionControl, all four existing Edge Functions, Google Apps Script and all nine pre-existing migrations. Assessment creation/draft selectors and explicitly listed UI/type files changed as described below.

Build output retains the baseline large-main-chunk warning and two upstream Zod comment-annotation warnings. The three new administrator pages are separate lazy-loaded chunks; the Excel parser belongs to the consultation-page chunk. No production deployment was performed.

### Restricted executor detail

This execution sandbox has no `/proc`. Unmodified Vitest/Tinypool completed tests but then hung when `process.memoryUsage()` threw `ENOENT: uv_resident_set_memory`. This reproduced on Node 24.19.0 and a separately invoked Node 22.22.0, including a single untouched baseline test.

For the completed runs, an **external, executor-only Node preload** catches only that missing RSS-probe error, obtains heap fields from `v8.getHeapStatistics()` and supplies RSS as zero. It changes no application or scoring behavior. The runner's dependency source was restored after diagnostics before the final tests. The preload is not included in the patch and is not required by the application. Normal workstation/CI installation instructions remain `npm test`; if your environment also omits `/proc`, provide equivalent resource-probe support in that environment.

This limitation is distinct from a test failure: the reported 118 assertions/tests completed with successful runner exit after the resource-probe workaround.

## What the tests cover

| Requirement areas | Executed evidence | Remaining live or visual checks |
| --- | --- | --- |
| Consultation import, mapping, multiple sheets, malformed/blank rows, multiline text/order, formula warnings, missing cached values, macro/size limits | Real `.xlsx` fixture round-trip, parser validation tests and transactional PostgreSQL import tests | Try representative real consultation workbooks in the deployed UI |
| Username resolution, stable ownership, repeat imports, later consultations | SQL UUID/username checks, association retained after username change, idempotent duplicate/import-date tests | Confirm actual account directory and real workbook mapping |
| Remarks, blank/1–5 scores, review progress, finalization, reopening and audit | SQL persistence/re-read, count/average checks, revision conflicts, every-item review requirement and audit tests | Logout/login review continuity through a real Supabase browser session |
| Admin-only consultation and analytics data, direct writes, inactive accounts | PostgreSQL roles and real RLS/GRANT/function execution tests for clients, anonymous users and inactive admins | Signed JWT/PostgREST API checks and direct-route browser checks in staging |
| Single new Business Assessment and assigned scope | Factory and server-rendered UI tests; full Detailed SQL insert, Quick rejection, forged/duplicate snapshot rejection | End-to-end browser onboarding, start and guided-answer interaction |
| Historical Quick drafts/submission and original snapshots | SQL UPDATE/finalization and immutable-type tests; existing scoring, snapshot and upgrade compatibility tests retained | Open actual historical findings and private report downloads |
| Assessment Domain, Domain Element, Process Category, POPIT and Subprocess | Each filter recomputes scores; historical/custom/HR labels; no inferred missing classifications | Interactive chart/layout review with your organization population |
| Unscored answers, missing domains, scope differences and equal organization weighting | Existing scorer equivalence, N/A/unknown/informational/null tests, signature differences, latest-before-question-filter selection | Consultant review of real cohort comparability |
| Organization drill-down and trends, zero/one/many datasets | Original IDs retained; individual versus cohort time series; sample and empty-state data tests | Browser chart interactions, responsive/keyboard usability and organization links |
| More than 1,000 records | Real SQL paging across 1,006 submitted rows and client pagination over 1,253 returned rows | Production load/performance observation at your data scale |
| Empty/answered/fully answered/submitted drafts | Draft selector tests, store queue tests and client-page server rendering; no deletion | Click logo/domain navigation in a real browser and retry after an actual interrupted request |
| Save failure reporting | Queue rejection/retained progress/retry tests; existing finalization tests | Actual network interruption and navigation behavior |
| Username/email authentication, organizations and classification compatibility | Existing unit suites retained; protected implementation files unchanged | Real Supabase sign-in/account creation/deactivation checks |
| Findings release, private reports and three Gmail workflows | Real PostgreSQL release/report/Storage RLS and all three notification-event kinds; notification/report code unchanged | Live Edge Functions, Storage HTTP downloads, Gmail/Apps Script delivery and retry controls |

PGlite runs PostgreSQL 17.5 in memory. The tests apply **all original migrations** before the new migration, with minimal `auth`/`storage` schemas and roles that model the database boundary. This validates SQL execution, transactions, constraints, policies and authorization; it does not validate Supabase Auth's JWT issuer, PostgREST deployment/schema cache, hosted Storage behavior, Edge Function runtime, Vercel or Gmail.

### Not performed

- No migrations or writes against a live Supabase project.
- No authenticated production login, email send, findings release or report download.
- No Vercel or Edge Function deployment.
- No real-browser visual/interaction sign-off. The available Playwright runtime lacked an installed browser; its attempted Chromium download returned an invalid/truncated archive. Server-rendered UI assertions and build/type checks passed, but they do not establish visual layout or browser interaction correctness.

Use the administrator/client checklists in `TSG_ENHANCEMENTS_INSTALLATION.md` to complete these staging checks before normal production use.

## Implementation decisions and practical limits

- Consultation workbooks are parsed locally; originals are not retained. The database stores the complete selected text, source rows, mapping and sheet metadata. This avoids creating a new file-storage exposure.
- Import deduplication uses server-computed content/date/worksheet identity within a client UUID. Repeating the same data opens the original; different content or consultation dates create new records. Filename/title changes alone do not duplicate the same consultation.
- Only existing username-bearing client accounts can be selected for the username import workflow. Legacy email sign-in remains unchanged; importing for a legacy client with no username is outside that selector's scope.
- Remarks/scores save per question; general observations/status save separately. Browser-close warnings identify unsaved edits. Save before using workspace navigation. Concurrent stale edits are rejected, and reviewed-item edits reopen the parent consultation with a durable audit record.
- Consultation scores are administrator-assigned and separate from formal assessment maturity.
- The new assessment start always selects Detailed. Historical `quick` types and flags remain intact; legacy factories/upgrade helpers remain for historical compatibility tests and existing readers.
- Empty draft rows remain persisted when needed for routing and are hidden from client resume/directory lists. Admin operational records remain available. Zero, N/A and unknown values count as answers; whitespace-only, null, empty-array and nonfinite values do not.
- One account UUID represents one organization; identical names do not merge accounts. All-history averages remain balanced by organization, while coverage counts questions. Trend samples deliberately use all matching historical submissions.
- Current taxonomy fills filter choices; historical scoring/classification membership comes only from snapshots. Unknown historical labels remain IDs/Unclassified, apart from the HR import's explicitly frozen function names. No taxonomy backfill runs.
- Analytics loads paginated, minimized snapshots into the admin browser and uses the existing scorer. The original workspace already loads records too. Large datasets need memory/performance monitoring and a reviewed future server-aggregation strategy. New submissions during a paged read may need Refresh.
- No new environment variables, new Storage buckets, notification changes or Edge Function deployments are needed.

## Files changed

The migration column indicates whether a file's feature depends on the new SQL migration. Existing source files retain their normal locations and architecture.

| File | Change | Purpose | New SQL needed | Limit / compatibility note |
| --- | --- | --- | --- | --- |
| `package.json` | Modified | Add pinned Excel/ZIP parser dependencies and development PostgreSQL tests. | No | Fresh npm ci requires official SheetJS CDN access. |
| `package-lock.json` | Modified | Lock added packages while preserving existing resolved versions. | No | Includes platform-compatible optional packages. |
| `src/main.tsx` | Modified | Add lazy-loaded, administrator-guarded consultation/detail/insights routes. | Yes | Direct client URLs redirect out. |
| `src/components/layout/AppLayout.tsx` | Modified | Add admin sidebar links and detail-route active state. | Yes | Existing logo save/flush implementation is unchanged. |
| `src/components/assessment/SavedAssessmentsPanel.tsx` | Modified | Use answered-only draft selector and single-assessment empty-state wording. | No | Historical type labels remain visible. |
| `src/config/appConfig.ts` | Modified | Disable the legacy new-Quick feature flag. | Yes | Database guard is the authoritative cloud restriction. |
| `src/pages/AssessmentSelectionPage.tsx` | Modified | Replace format choices with one full Business Assessment start and current assigned scope. | Yes | Uses existing onboarding and draft save paths. |
| `src/pages/CompanyInfoPage.tsx` | Modified | Ignore legacy type query parameters for new starts and default profile path to Detailed. | Yes | Existing organization/contact form fields and validation remain. |
| `src/pages/ConsultantOverviewPage.tsx` | Modified | Hide empty client drafts, show answered-draft KPI and route completed drafts to review. | No | Admins retain operational inbox access; release/notification controls remain. |
| `src/pages/LandingPage.tsx` | Modified | Update new-assessment marketing text to the single full flow. | No | Local example reports remain. |
| `src/pages/ResultsPage.tsx` | Modified | Replace historical Quick upgrade promotion with the standard new-assessment entry. | No | Historical findings, scores and PDF paths remain. |
| `src/pages/ClientDirectoryPage.tsx` | Modified | Count/preview/validate assigned areas using Detailed questions. | No | Client creation and status workflows remain. |
| `src/pages/CloudQuestionBankPage.tsx` | Modified | Relabel legacy flags, remove Quick-bank prerequisite and freeze future process labels when saving a question. | Yes | No automatic question-bank rewrite or HR changes. |
| `src/pages/QuestionBankPage.tsx` | Modified | Clarify Business Assessment and historical Quick labels in local editor. | No | Legacy fields preserved. |
| `src/pages/AdminSettingsPage.tsx` | Modified | Show full Business Assessment and preserved historical Quick status. | No | No new configuration variables. |
| `src/services/assessmentService.ts` | Modified | Add full-assessment factory and reject empty/nonfinite answer values in completion checks. | Yes | Scoring formulas and legacy factories preserved. |
| `src/services/draftService.ts` | Modified | Require at least one visible answered snapshot question for resume lists. | No | No draft deletion or migration. |
| `src/types/assessment.ts` | Modified | Add optional frozen process/subprocess labels for future snapshots. | No | Historical JSON remains readable. |
| `vite.config.ts` | Modified | Include both .ts and .tsx tests, including the existing chart suite. | No | Production Vite configuration otherwise unchanged. |
| `src/tests/savedAssessments.test.ts` | Modified | Cover hidden empty drafts, valid uncertain/zero answers and preserved records. | No | Tests run without production access. |
| `src/pages/InitialConsultationsPage.tsx` | Added | Admin overview, username selection, Excel mapping/validation/preview and atomic import. | Yes | Limits and duplicate behavior are documented. |
| `src/pages/InitialConsultationDetailPage.tsx` | Added | Saved question remarks/ratings, review summary, conflict handling and recent audit history. | Yes | Explicit per-question and summary Save actions. |
| `src/pages/OrganizationMaturityInsightsPage.tsx` | Added | KPI/filter dashboard, responsive charts, coverage tables, organization links and distinct trend views. | Yes | Browser visual sign-off remains a staging task. |
| `src/services/consultationWorkbook.ts` | Added | Bounded xlsx parsing, heading suggestions, mapping validation and row/formula diagnostics. | No | Cached formula values require administrator verification. |
| `src/services/consultationService.ts` | Added | Consultation read/pagination and authenticated transactional RPC adapter. | Yes | No local production-data fallback. |
| `src/services/maturityAnalytics.ts` | Added | Pure snapshot filtering/aggregation with existing scorer, scope signatures and balanced cohorts. | No | No statistical scope adjustment or inferred taxonomy. |
| `src/services/maturityService.ts` | Added | Admin analytics RPC loading with advancing UUID cursor and no fixed row ceiling. | Yes | Browser aggregation remains memory-bound at large scale. |
| `src/types/consultation.ts` | Added | Consultation, item, client, review and audit data contracts. | Yes | Separate from assessment types/scores. |
| `src/types/maturity.ts` | Added | Analytics filters, source records and metric contracts. | No | Organization identity is the account UUID. |
| `src/tests/consultationWorkbook.test.ts` | Added | Real workbook round-trip, custom mapping and malicious/invalid input cases. | No | Uses synthetic local fixtures only. |
| `src/tests/maturityAnalytics.test.ts` | Added | Scorer equivalence, filter/coverage/weighting/history/signature and >1,000-row loading tests. | No | Does not call production APIs. |
| `src/tests/draftLifecycle.test.ts` | Added | Full start, answer queue flush/failure/retry and resume/submission state tests. | No | Network boundary is mocked. |
| `src/tests/clientFlowRendering.test.tsx` | Added | Server-rendered single-start, empty-draft hiding and review-ready client UI assertions. | No | Does not replace browser interaction testing. |
| `src/tests/studioDatabase.test.ts` | Added | Execute original/new migrations and test transactions, authorization, history and SQL pagination. | Yes | Runs only in disposable in-memory PostgreSQL. |
| `src/tests/helpers/studioDatabase.ts` | Added | Build isolated auth/storage schema and PostgreSQL roles for migration tests. | No | No live credentials used. |
| `supabase/migrations/20261022000000_consultations_and_maturity_insights.sql` | Added | Add consultation schema/RLS/RPCs/audit, analytics endpoint, new-assessment guard and targeted archive prerequisite update. | Yes | Apply after all supplied earlier migrations; no existing rows changed at installation. |
| `supabase/verification/verify_studio_enhancements.sql` | Added | Read-only schema, policies, privileges, trigger/index and observation checks for SQL Editor. | Yes | Production counts are observed, not hardcoded. |
| `TSG_ENHANCEMENTS_INSTALLATION.md` | Added | Beginner-friendly backup, patch, migration, deployment, recovery and live verification guide. | Yes | Follow staging checklists before production use. |
| `TSG_ENHANCEMENTS_VERIFICATION.md` | Added | Baseline audit, executed evidence, limitations, assumptions and per-file change summary. | No | Explicitly separates local evidence from live validation. |
