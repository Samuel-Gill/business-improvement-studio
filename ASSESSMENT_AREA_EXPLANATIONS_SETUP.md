# Assessment area descriptions — UI-only update

This patch adds plain-language introductions provided by TSG for eight existing assessment areas: Legal & Compliance, People & Organization (HR), Customer Service, Sales & Distribution, Materials Management, Finance & Accounting (FI/CO), Organizational Change Management (OCM), and Technical Infrastructure. It does not create new domains, change domain IDs, modify database descriptions, or rewrite question snapshots.

## Where to find them

- **Client landing page:** concise overviews beneath recognized assessment areas.
- **Client Start New Assessment:** descriptions of assigned areas, with an expandable **About** panel for the full explanation.
- **Client Guided Assessment:** an **About [current area]** panel after the domain navigation cards. The panel follows the currently displayed question's domain and is collapsed by default.
- **Admin → Clients → Assessment configuration:** short descriptions and optional expanded text alongside the assignment checkboxes. Expanding the text does not change checkbox selection.
- **Admin → Questions → Create/Edit:** contextual **About** text for the selected domain. It does not alter category filtering, question saving or classifications.

The copy lives in `src/data/assessmentAreaDefinitions.ts`. It is keyed by stable domain ID; custom and other areas continue using their existing database-provided descriptions. The expandable UI is shared by all screens.

## Applying

From your repository root:

```bash
git apply --check assessment-area-explanations.patch
git apply assessment-area-explanations.patch
npm run typecheck
npm test
npm run build
```

This is **frontend-only**: deploy the updated frontend to Vercel in the normal way. No Supabase SQL migration, database reset, Edge Function deployment, or env change is required.

Verify visually on desktop and mobile: the assigned-area cards are readable, expandable guidance opens/closes, changing the current assessment domain updates the guide, editing a question does not change its domain selection, and assignment checkbox clicks remain independent of the guide. Dark mode and custom domain fallback should also be checked.
