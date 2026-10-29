# Manage all assessment areas — archive, restore and legacy Operations deletion

## Apply in order

Prerequisite: the existing Operations archival patch (`20261109000000_archive_legacy_operations_domain.sql`) and the prior question-count migration must be deployed. This patch builds on their UI and DB definitions.

1. Review/backup your Supabase data before applying a schema/RPC change.
2. Apply Git patch, then deploy `supabase/migrations/20261110000000_manage_all_assessment_areas.sql` to the same Supabase project used by the app.
3. Run the read-only `supabase/verification/verify_manage_all_assessment_areas.sql` query.
4. Run `npm run typecheck && npm run build`; deploy the frontend to Vercel.
5. In Admin → Question bank → Manage assessment areas, verify Archive appears on every active card, and Restore on every archived card. Operations and custom archived areas additionally show Delete permanently.

## How the actions work

- **Archive:** prompts for confirmation; requires active TSG admin authentication; retires the area's active bank questions, removes it from future client assignments, and adjusts unfinished **multi-area** drafts. Single-area drafts, submitted assessments, report files and released findings remain preserved. This can remove answers from multi-area drafts, so review before confirming.
- **Restore:** makes the domain active. It **does not** reenable retired questions or automatically restore client assignments/question-count settings. To use the area again, review and republish its questions and explicitly assign the area to the relevant clients. In particular, restoring Operations initially brings back an area with **zero active questions**.
- **Delete permanently:** available only for an archived **Operations & Process** area and archived custom areas. Requires typing the exact area name, then atomically removes its catalog row, all retired bank questions and domain Data Objects. Published assessments and historical reports are intentionally preserved. **Deletion cannot be undone; the 15 retired Operations questions will no longer be available to republish.**

The four other original built-in domains (Legal & Compliance, Finance & Accounting, HR, and Technical) can be archived/restored but not permanently deleted. The application relies on these stable identifiers and historical imports.

## Server safeguards

- Archive/restore RPC checks active administrator rights; deletion is also admin-authorized and transactional.
- Archive refuses to leave any client's future scope empty, to retire a question referenced by another **active** area, or to leave no published Business Assessment questions.
- Delete requires the area to be archived; it blocks cross-area references (including retired questions), nonempty client assignment dependencies and Data Object cross-references.
- SQL migration only redefines the existing RPC functions, and does **not** automatically delete or archive anything on deployment.
- Database tables, question/assessment snapshots, report storage paths and assessment scoring rules are unchanged by installing the patch.

If a request fails, the admin UI displays the server message. Do not bypass constraints by directly editing the domain table or deleting question-bank rows.
