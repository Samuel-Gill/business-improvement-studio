# Retire legacy Operations & Process assessment area

The original **Operations & Process** domain (`operations`) is protected from the normal archive button. Its 15 original question records use IDs `OPE-01` through `OPE-15`. A dedicated, forward-only migration archives that **one legacy domain only**; no `DELETE` or `TRUNCATE` is used.

## Result

- The area disappears from **Manage assessment areas (Active)** and new client assessment assignments. It remains listed under **Archived areas** for audit; the screen marks it as a permanently retired built-in legacy area rather than presenting a broken Restore button.
- Its original questions remain in `question_bank` as `active=false`, so their content, IDs and classification remain available for historical reference and audit.
- Existing saved drafts, submitted assessments, answer snapshots, report records, files and findings are not rewritten or removed. Drafts that already contain Operations retain their frozen questions.
- Multi-area client assignments lose only `operations`; other selected domains and question counts remain. New assessments cannot use Operations.
- The migration can be rerun without additional changes.

## Deployment

1. **Back up your Supabase database**, and check the target environment. Review the files in this patch.
2. Confirm there are no clients assigned **only Operations & Process**:
   ```sql
   SELECT owner_id FROM public.client_assessment_scopes
   WHERE 'operations'=ANY(domain_ids) AND cardinality(domain_ids)=1;
   ```
   If rows appear, use **Admin → Clients** to assign at least one other appropriate area to those clients first. The migration deliberately refuses to create an empty assignment or automatically assign clients unrelated areas.
3. Apply `supabase/migrations/20261109000000_archive_legacy_operations_domain.sql` using your usual migration workflow. Apply earlier pending migrations (including `20261108000000_client_assessment_question_limits.sql`) in chronological order.
4. Run `supabase/verification/verify_legacy_operations_archive.sql`. Expected: `operations.active=false`, zero active Operations questions, the original OPE rows retained, and zero client scopes assigning Operations. Historical assessment counts may be greater than zero, which is correct.
5. Deploy the frontend so the Archived area displays a non-actionable legacy status rather than an unusable restore action. Refresh the app / re-login to reload cloud domain and question caches.

## Guardrails

The migration aborts **atomically** if a client is assigned only Operations, an active question in another domain depends on an active Operations question, the published question bank would lose all quick/detailed questions, or additional unexpected active Operations question IDs exist. Resolve the identified condition and retry. No other built-in or custom assessment areas are archived.

**Do not edit or re-run older migrations to remove OPE questions.** Earlier migrations and historical question references are retained for clean installs and auditability. If the area is ever needed again, restoration requires an intentional new migration, with revalidation of its retired questions and client assignments.

No Edge Function changes are needed. Unlike a purely frontend fix, this patch **does require running the database migration**; `git apply` by itself does not change Supabase.
