> **Current cloud notification setup (Gmail demo):** Follow [GMAIL_NOTIFICATIONS_SETUP.md](GMAIL_NOTIFICATIONS_SETUP.md) for Apps Script, the new Supabase migration, and Edge Functions. In cloud mode, clients receive a submission receipt, admins receive a submission alert, and clients are emailed when findings are released. The legacy Resend setup below applies only to the original/local email endpoint and is not required for these Supabase notification emails.

## Optional Supabase backend (new)

The project now supports **two modes**:

- **Local mode (default):** leave both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` unset to keep the original demonstration login, IndexedDB storage and original local workflow.
- **Cloud mode:** configure both Vite variables to use Supabase Authentication, role-protected client records, centrally managed questions, private stored PDFs, and administrator-only report emails through a Supabase Edge Function + Resend.

Start with **[SUPABASE_SETUP.md](SUPABASE_SETUP.md)**. Run the included SQL migration to create the RLS-protected schema and seed all **75 current questions**. Create users under Supabase Authentication, promote your administrator through SQL Editor, deploy `send-assessment-report`, and set its Resend / admin-recipient secrets. No backend is provisioned merely by applying the patch.

Cloud mode does **not** fall back to local authentication when Supabase is unreachable. The local demonstration passwords must never be used to protect real customer information. Do not store Supabase service-role or Resend keys in frontend `VITE_` variables.

---

# Business Improvement Studio

A professional, mobile-responsive React + TypeScript business assessment and consulting workspace. The source code is ready to install, configure and deploy to Vercel. The application runs its assessment logic and draft storage in the browser; an intentionally small **Vercel serverless endpoint** handles the security-sensitive step of emailing private PDF reports.

**Version:** 1.0.0. **Node.js:** 20.19+ (22 LTS recommended). **Package manager:** npm.

## 1. What is included

- Landing page with two assessment modes: **Quick** (25 shared-bank questions; approximately 5–8 minutes) and **Detailed** (75 questions; approximately 20–35 minutes, with conditional questions).
- Organization/contact form with Zod validation and explicit data-processing/email consent.
- Five business areas: Legal & Compliance, Finance & Accounting, Operations & Process, People & Organization, Technology & Digital.
- Maturity, agreement, positive/negative likelihood, yes/no/partial, multiple/single choice, date, numeric, currency and percentage formats, plus Unknown and Not Applicable.
- Optional comments on all questions and evidence-level prompts for Detailed assessments.
- IndexedDB draft autosave, back navigation, progress, final review, resume from the same browser and Quick-to-Detailed upgrade that copies compatible answers to a new record.
- Weighted question/domain scoring, neutral handling of unavailable answers, reverse scoring and configurable bands/weights.
- Recharts radar, bar, risk distribution and priority matrix; response-derived strengths and actionable gaps.
- Rules-based recommendations linked to specific answers, hypotheses marked as unverified, and an editable local 90-day blueprint.
- A4, vector-graphics PDF reports with cover, executive summary, domain charts, findings, priorities, roadmap and methodology. **Admin PDFs also include the full question/answer/comment register**; clients receive a more concise report.
- Live email integration through a Vercel Function + Resend that attaches the **admin PDF and an importable JSON assessment data record**. No fake send confirmations.
- Local admin workspace with imports/exports, filtering, demo data, full report downloads, question-bank overrides and configuration guidance. **No shared admin database, authentication or device synchronization is claimed.**
- Light/dark mode with system preference, WCAG-minded contrast, accessible controls, responsive charts and mobile drawer navigation.

## 2. Run locally

```bash
npm install
npm run dev
```

Open the URL displayed by Vite (normally `http://localhost:5173`). This launches the browser UI only. For **end-to-end email testing**, install/sign in to Vercel CLI, configure credentials (below), then run `npx vercel dev` instead.

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

The production build exports a static React SPA in `dist/`; the serverless route is `api/send-report.ts`. Development uses Vite; Vercel deploys and serves the route alongside static assets.

### Important delivery/test note

The package dependencies have **not** been downloaded or executed in the authoring environment because access to the npm registry is unavailable. TS/TSX syntax checks and the offline scoring-logic checks were performed. **Do not treat this as a tested production deployment.** After `npm install`, run `npm run typecheck`, `npm test`, `npm run build`, and browser checks on actual devices before putting real confidential client data into it. See the testing checklist below.

## 3. Configuration / branding

The only public application-wide configuration is `src/config/appConfig.ts`.

Edit `branding.appName`, `appShortName`, `appDescription`, `appLogo`, `appMark`, `appFavicon`, `appThumbnail`, `consultant.companyName`, `consultant.email`, `consultant.supportEmail`, and `email.adminEmail`. The application name appears in the header, sidebar, browser title, landing page, reports and email contents. The full wordmark is loaded from `branding.appLogo` for sign-in, and the cropped symbol from `branding.appMark` is used for the header, sidebar, and report cover. The report has its own consistent print colors regardless of light/dark mode.

Place your image files in `public/assets/` and set paths relative to `/`, e.g. `/assets/brand-logo.png`. The supplied TSG artwork is stored at `public/assets/tsg-logo.png`. The compact symbol is `public/assets/tsg-mark.png`; browser and Apple touch icons are `public/favicon.png` and `public/apple-touch-icon.png`.

You can disable Quick/Detailed paths, comments, drafts or progress from `appConfig.assessment`. Adjust `domainWeights` and `scoreThresholds` there. The base equal-domain weights are 1 for each. Your own scoring method should be explained to clients and validated with professionals before production use.

### Report access and content

In `appConfig.reports`, change `allowClientDownload` to `false` to remove **all client-facing PDF download controls**, or `allowAdminDownload` to `false` to remove the separately configured local admin PDF button. Use `includeDetailedAnswers`, `includeCharts` and `includeRecommendations` for report composition policies; if you modify the layout, update `src/services/pdfService.ts` accordingly. **Client-download hiding is a UI feature, not a security boundary.** The client may already have all assessment data in browser memory/IndexedDB. For hard access restrictions, move the report and assessment data behind authenticated secure storage.

## 4. Question bank changes

The canonical bank is `src/data/assessmentQuestions.ts`. It defines 75 original questions, 15 per domain; 5 per domain are flagged for Quick Assessment. The Quick and Detailed experiences **never duplicate questions**. Documentation comments in the file describe editing, ordering and weighting.

Each row is `[stable ID, subcategory, question text, recommendation tag, optional metadata]`, for example `['FIN-01', 'Cash flow & liquidity', ..., 'cashflow']`. IDs are explicit, not position-generated.

1. Change question text in the corresponding row. Use plain observable wording suitable for the relevant jurisdiction and business.
2. Set `weight: 1.4` to adjust importance (valid range `(0,10]`).
3. Set `quickAssessment: true` to include an additional item in Quick, or `false` to exclude it. Set `detailedAssessment` independently.
4. Choose `responseType` (`maturity`, `agreement`, `likelihood`, `yes_no_partial`, `single`, `multi`, `number`, `currency`, `percentage`, `date`). Provide `options` for `single`/`multi`; add `optionScores` when a single-select should be scored.
5. For negative likelihood questions use `reverseScored: true`. For contextual numeric inputs use `scoringRule: 'informational'`.
6. Add `conditionalRules` if a question applies only after a specific previous response, e.g. inventory items after `OPE-12 === 'Yes'`.
7. To **add** a question, assign a fresh ID (e.g. `FIN-16`). IDs are never positional and must never be reused. To **reorder** questions, move the entire tuple to the desired position within its domain. To retire a released question, remove its tuple only from the future bank and preserve historic assessment snapshots; a removed ID must never be reused. Validation catches duplicate/invalid configurations.
8. Increment `QUESTION_BANK_VERSION` for published changes. The application stores a full question-bank snapshot in each assessment for historical reproducibility.

The Admin Question Bank screen also permits **local browser-specific overrides** to text, weight, Quick inclusion and required flags. These are used only for newly created assessments and do not change the checked-in TypeScript file; moving configurations between devices requires code changes/redeployment or custom tooling. Local override versions are labeled with an additional hash.

Question configuration is validated at startup; errors block the UI instead of silently altering scores. Scoring is kept out of React components in `src/services/scoringService.ts`. Recommendation templates are in `src/data/recommendationRules.ts`; the engine uses actual low-scoring answers and associated tags.

## 5. Email delivery (real provider, not simulated)

A browser-only EmailJS integration does not meet the PDF attachment requirement as reliably as a minimal serverless function. This project uses **Resend**, which supports base64 email attachments. The Vercel endpoint is ~one serverless function, with a Cloudflare Turnstile challenge verified server-side to limit abuse.

### Step-by-step

1. Create a free account at [Resend](https://resend.com/). Verify a sending domain and create an API key. Use an address on that verified domain for `EMAIL_FROM`.
2. Change `src/config/appConfig.ts`: `consultant.companyName` and **`email.adminEmail`** to the actual authorized administrator mailbox. The endpoint rejects an `@example.com` placeholder destination.
3. Create a [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/) site for the public origin. Obtain a **site key** (public) and **secret key** (private). Allow your production hostname. For local dev, use Turnstile's official test keys only with a test configuration.
4. Copy `.env.example` to `.env.local`, set `VITE_TURNSTILE_SITE_KEY` (public site key), `TURNSTILE_SECRET_KEY` (server-only), `RESEND_API_KEY` (server-only), `EMAIL_FROM` (verified sender), and optionally `ALLOWED_ORIGIN` (`https://your-app.example`). On Vercel, add the same variables in project settings for each environment. Never set `VITE_RESEND_API_KEY`, and never put secret keys in appConfig or commit `.env.local`.
5. Run the full Vercel runtime with `npx vercel dev`, or deploy to Vercel. **`npm run dev` alone cannot serve `/api/send-report`.**
6. Complete an assessment using your authorized test contact and challenge. On submission, the client constructs a PDF and JSON data file. The endpoint verifies the challenge, validates identity/size, and sends an email **from `EMAIL_FROM` to the fixed `appConfig.email.adminEmail`** with both files attached. The email includes organization/contact, industry, type, date, overall and five domain scores, completion and top priorities.
7. Confirm that the response contains a Resend provider ID (displayed as accepted). Check the actual mailbox, inspect the PDF/JSON attachments, and import the JSON through Admin Workspace. Provider **acceptance** is not proof of final inbox delivery; also inspect delivery status in the Resend dashboard.
8. Test a failure by temporarily withholding a server configuration value, disabling network access, or using an invalid token. The app must preserve the submitted record, show a clear failure and allow a retry (after new security verification). It uses a stable provider idempotency key based on the assessment ID to reduce accidental duplicate sending.

**Current published free tier** (verify when configuring): 3,000 emails/month, 100/day, 3 sending domains. Resend supports attachments. Vercel functions impose a 4.5 MB body limit. This app deliberately limits encoded PDF to 3.5 MB (decoded content to 2.5 MB) and JSON to 0.8 MB, smaller than platform maxima. Larger reports require an alternative authenticated upload/storage workflow. Official sources: [Resend pricing](https://resend.com/pricing), [Resend attachments](https://resend.com/docs/send-with-attachments), [Vercel limits](https://vercel.com/docs/functions/limitations), [Turnstile verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

**Email error / data retention:** the assessment remains in IndexedDB, even if email fails; email status can be retried on the results page. Browser data can still be cleared, lost or accessed by other users of the same browser profile. Export important raw assessment data and store it in an approved system. The app has **no shared submission inbox, retention scheduler, authenticated audit log or encrypted server database**.

## 6. Deployment to Vercel

1. Commit the repository to a private or internal Git repository (do not commit `.env.local`).
2. Import that repo into [Vercel](https://vercel.com/), select the Vite framework preset and Node 20+.
3. Build command `npm run build`, output directory `dist`.
4. Set the server-only and public environment variables detailed above.
5. Set `ALLOWED_ORIGIN` to the exact production origin (including `https://`), verify the sending domain and Turnstile hostname.
6. Deploy, test the app, a real email with both attachments, exports and mobile layouts.

`vercel.json` handles client routes and retains `/api/` routing to Vercel Functions.

## 7. Business framework references

Question content is original; it is informed by broad, well-established management principles rather than copying proprietary assessments.

- [COSO Internal Control - Integrated Framework](https://www.coso.org/internal-control): control environment, risk assessment, activities, information/communication and monitoring.
- [NIST Cybersecurity Framework 2.0](https://www.nist.gov/cyberframework): govern, identify, protect, detect, respond, recover.
- [ISO quality management principles](https://www.iso.org/quality-management/principles): customer focus, process approaches, evidence-based decisions and improvement.
- [ISO 31000 Risk Management](https://www.iso.org/iso-31000-risk-management.html): principles and guidance for assessing and treating risk.
- [SHRM](https://www.shrm.org/): HR practice and workforce management.
- [SBA business resources](https://www.sba.gov/business-guide/manage-your-business): business planning, funding, financial controls and operations.

Assessments are **not** official ISO, COSO or NIST certifications and do not replace advice from locally qualified professionals.

## 8. Sample data and PDF

Select **Explore sample results** from the landing page, or **Load demo** from Admin Workspace. This seeds two **clearly labeled fictional** Samuel Labs records (Quick and Detailed). Scores, charts, recommendations and roadmap all derive from the answer records, and a sample PDF can be generated in the browser by using the report button or admin workspace.

Use **Reset demo** to remove demo records without affecting real assessments. A separate sample PDF `Riverbend-Supply-Co-Sample-Assessment.pdf` is included in the delivery package as a static visual illustration; it is not needed to run the app.

## 9. Scoring methodology

- Answers are normalized to 1–5, with reverse scoring for negatively worded likelihood questions. Yes / Partial / No maps to 5 / 3 / 1.
- Unknown, unanswered and Not Applicable are not assigned a score. Unscored numeric/date/categorical answers are used only for context.
- Domain scores are weighted averages of **applicable scored** answers. Overall is a weighted average of assessed domain means, with equal domain weights by default. A missing domain is **not** silently assigned a neutral score; coverage is reported separately.
- Bands: Critical 1.00–1.79, Developing 1.80–2.59, Needs Improvement 2.60–3.39, Established 3.40–4.19, Optimized 4.20–5.00.
- The displayed percentage is `score / 5 × 100` (not percentile rank). Completion counts responses including Unknown/Not Applicable; a separate count tracks numerically scored items. Evidence grading is based on **self-reported documentation**, not independent verification.
- Recommendations follow actual individual low-scoring questions (`<3.4`), with explanatory evidence. Approximate impact/effort and root-cause hypotheses are **consulting screening judgments**, not measured financial savings or verified root causes.

## 10. Security, privacy, and limitations

- Drafts, scores and reports stay on the client's device unless they explicitly submit (and email sending succeeds). The app intentionally has **no paid database, login or shared server state**.
- The public Admin route is a **local browser viewer, not an authenticated administrative console**. Keep the app on trusted devices; do not present a public route as secure. For sensitive enterprise use, implement authentication, access policy, encrypted storage, retention/deletion controls and consent records.
- Email reports contain organization/contact information and potentially confidential answer comments; obtain informed consent, adopt a lawful retention policy and ensure the recipient mailbox is protected.
- The admin destination is **not taken from an untrusted client field**; it is a fixed server import of `appConfig`.
- Resend credentials stay in Vercel environment variables. The Turnstile secret is server-only, and the Siteverify API is checked for each send. Optional `ALLOWED_ORIGIN` restricts the browser origin but is not a substitute for authentication or rate limiting. Consider adding server-side quotas/auditing if traffic grows.
- Reports disclose limitations; the application is not a legal, financial, accounting or cybersecurity audit. Do not infer regulatory compliance without a jurisdiction-specific professional review.
- The generated report has no guaranteed financial opportunity estimate because adequate quantitative proof is generally absent. This is intentional rather than fabricated saving claims.

## 11. Test checklist

Run `npm run typecheck`, `npm test`, `npm run build`, and browser tests with width presets **320, 375, 390, 768, 1024, 1440 px**, both light/dark modes and keyboard navigation.

Automated tests in `src/tests/assessment.test.ts` cover bank validation, 75/25 counts, positive/reversed likelihood, Unknown/Not Applicable, normalized/weighted scores, threshold boundaries, conditional visibility, upgrades, recommendations, demo data and required questions.

Manual acceptance items:

- Quick, Detailed and Quick-to-Detailed flows
- Company/contact validation and consent
- Question autosave, back-navigation and resuming an unfinished draft after reload
- All response types, comments and evidence labels
- Scoring, domain charts, recommendations and flagged incomplete coverage
- Local import/export and preserved historical question snapshots
- Client PDF, Detailed admin PDF (all answers and comments), page overflow, logo and vector charts
- Actual provider success, failure, attachments, test inbox and retry
- `allowClientDownload` true/false, `allowAdminDownload` true/false
- Theme persistence and responsive mobile menus/visuals
- Preventing duplicate sends and keeping private secrets server-only

## 12. Directory map

```text
api/send-report.ts                 Vercel Resend + Turnstile endpoint
src/config/appConfig.ts           Public configuration and branding
src/data/assessmentQuestions.ts   75 original questions; Quick subset
src/data/recommendationRules.ts   Business-specific recommended actions
src/data/demoData.ts              Two sample assessments
src/services/assessmentService.ts Validation, snapshots, upgrade, flow
src/services/scoringService.ts    Weighted maturity calculation
src/services/recommendationService.ts   Response-linked recommendations
src/services/pdfService.ts        Print-quality vector A4 reports
src/services/emailService.ts      Real serverless send client
src/services/storageService.ts    IndexedDB persistence
src/store/useStudioStore.ts       Zustand state
src/pages/*                       Landing, wizard, results, admin, findings, map, blueprint
src/components/*                  Layout, forms, charts, support components
src/tests/*                       Vitest business logic tests
public/assets/*                   Logo and promotional artwork
```

---

**Product readiness:** Complete functional source with a real provider adapter, but external accounts, credentials and DNS/domain verification must be supplied by the deployer. No live email has been sent or received in this package, and the production build could not be executed without installing packages. Treat the software as an implementation to be validated in your environment, **not** a deployed/verified production service.

## Demo access (frontend-only sign-in)

The React application includes a visual sign-in gate for showcasing the assessment workspace. All UI routes redirect to `/login` until an account signs in. Both configured roles currently have the **same access to features**. An administrator or client can sign out from the header (including during an assessment). A successfully signed-in account is remembered in the current tab's `sessionStorage` until sign-out or tab/session closure.

Edit **`src/config/authConfig.ts`** to change the two sign-in accounts. Each supports a username or email address and a password. The initial demonstration credentials are:

| Role | Username | Email | Password |
|---|---|---|---|
| Admin | `admin` | `admin@tsg.local` | `TSG-Admin-2026!` |
| Client | `client` | `client@tsg.local` | `TSG-Client-2026!` |

**Change the demonstration values before sharing the site.** Edit the file, rebuild, and redeploy. These values are bundled into publicly readable browser JavaScript regardless of their apparent complexity. This sign-in screen is **not secure authentication or authorization**: users can inspect credentials or alter session state using browser developer tools. It does not protect public assets or the `/api/send-report` endpoint. Both accounts share the same browser-local IndexedDB records if they use the same browser profile. Never store confidential client assessments in this version. For real use, replace this with a backend identity provider, server-side authorization checks, and separate client data access controls.

The auth state and route guard are isolated in `src/auth/AuthProvider.tsx` and `src/components/auth/RequireAuth.tsx` for straightforward migration to production authentication later. The branded sign-in screen is `src/pages/LoginPage.tsx`, and its TSG logo is `public/assets/tsg-logo.png`.
