# Consultant Blueprint Revisions and Official Report Release

This follow-up fixes the case where the TSG administrator changes an **Edit action** on the Blueprint page, but the client sees the old recommendations after **Release Findings**.

## Changes

- TSG administrators can save action text, suggested owner, timeframe and status to a separate Supabase revision record. Each change is versioned and audited. Assessment answers, question snapshots and scores are **not changed**.
- Administrators can revise an assessment **while its release is pending**. Once released, withdraw release before changing it.
- The administrator's **Mark ready for review** action loads the latest saved blueprint, creates a *client-version* PDF with the edits, and uploads it privately. Only after that succeeds does Supabase mark findings ready and send the findings notification.
- The server refuses to release findings if the stored consultant-reviewed PDF is absent or its revision is behind the latest changes. The stored PDF uses a unique immutable storage path to avoid replacing an earlier approved PDF in place.
- Client findings and Blueprint pages load the same persisted revisions. For newly consultant-reviewed releases, the client PDF download retrieves the **stored approved PDF** rather than regenerating an outdated report from the browser. Older releases retain their previous client-PDF behavior until re-released.
- The editable fields are **recommendations**, not clients' original questionnaire responses. Questionnaire answers and scores remain as the client submitted them.

## Installation order

1. Back up your production database (and ensure you can recover earlier report objects).
2. Apply `supabase/migrations/20261114000000_consultant_blueprint_publication.sql` **after** the explicit-question-selection migration `20261113000000_admin_selected_assessment_questions.sql`.
3. Redeploy `send-assessment-report` (the existing PDF-storage Edge Function):

   ```bash
   npx supabase functions deploy send-assessment-report --project-ref YOUR_PROJECT_REF --no-verify-jwt --use-api
   ```

   The function continues validating the caller's authenticated account; only TSG admins can publish reviewed PDFs. If your production function has a different JWT gateway policy, retain the deployment configuration already used by your project and confirm the endpoint enforces authentication.
4. Test locally: `npm run typecheck`, `npm run test`, `npm run build`, and `node scripts/verify-consultant-blueprint-publication.mjs`.
5. Deploy the updated frontend to Vercel.
6. **Only then release newly reviewed assessments**. Publishing fails safely rather than releasing the old PDF if the Edge Function or migration has not been deployed.

## Validation checklist

1. TSG admin opens a submitted, pending assessment, edits one Blueprint action, and saves; refresh the browser. The edited wording should remain.
2. Open the same assessment in another TSG admin session. The saved edits should match. A stale edit attempt should be rejected and require refresh.
3. Select **Mark ready for review**. The app creates a new private client PDF and marks findings ready only after the revised PDF is stored. If the publish step fails, status must stay pending.
4. Sign in as the client (or the Company Administrator for a consolidated assessment). The Results/Blueprint screens and the **Download PDF** action should show the same revised action text.
5. Confirm the original answers, ratings, maturity scores and question counts are unchanged.
6. Withdraw release, make another edit, then re-release. The server must reject an old PDF revision until a fresh reviewed PDF is uploaded.
7. Confirm clients and team contributors cannot save consultant edits or download another company's report.

## Already-released reports

The migration does **not** silently change historical released PDFs. To update an existing release, use **Withdraw release**, re-enter the consultant revisions (previous browser-only edits were never saved to Supabase), and **Mark ready for review** again. This temporarily hides findings until the new release is completed. Release-notification emails may be sent again; notify the client appropriately.

## Safety / rollback

For a new failure before deployment, simply do not release; the server requires the reviewed report. Do not roll back the SQL migration by deleting its migration record. If a production rollback is required, first stop new releases, back up the blueprint revision and audit tables, then redeploy the previous frontend/Edge Function together with a vetted forward-only SQL policy change. Otherwise an old frontend may bypass the new report publication workflow or remain unable to release findings. Stored reports and client answers should never be deleted for this rollback.

The browser creates a reviewed PDF using the existing `makePdf()` template and an authenticated TSG administrator uploads it; the server validates authorization and the revision number, but it does not independently render or semantically verify the PDF bytes. Keep the usual consultant review and staging checks before publication.
