# TSG Studio — Domain / Transformation classifications

This update changes the **Admin → Question Bank → Add question / Edit question** form. It is additive: it does not delete, rewrite or rescore existing questions, assessments, PDFs or notification records.

## What's new

The main classification fields appear in this order:

1. **Assessment Domain** — existing standard or custom domain.
2. **Domain Element** — Master Data, Business Process, Reporting; administrators can add custom options.
3. **Process Category** — existing business process categories, grouped by their original process type. Selecting a category automatically determines its underlying process type.
4. **Transformation / Change Element** — People, Organization, Process, Information, Technology; administrators can add custom options.
5. **Subprocess** — existing subprocesses for the selected category, or add a custom subprocess.

The existing **Process type** is retained under *Advanced process mapping* so existing business-process relationships, context explanations, reports, and scoring continue working. When creating an entirely new process category, choose its process type in the creation panel.

The two new option lists are shared across **all** assessment domains. These are classifications on **questions**; they do not affect which domains are assigned to a client.

New questions require both new element classifications. Existing questions may remain unclassified until an administrator chooses to update them. Saved labels are embedded in new question snapshots so historical assessments cannot be relabeled by later taxonomy additions.

## Install

1. Back up/commit your existing working project.
2. Download `Business_Improvement_Studio_Question_Domain_Change_Elements.patch` into the project root.
3. Run `git apply --check Business_Improvement_Studio_Question_Domain_Change_Elements.patch`. Stop and share the exact output if it fails.
4. Run `git apply Business_Improvement_Studio_Question_Domain_Change_Elements.patch`.
5. Run `npm run typecheck`, `npm test`, and `npm run build` locally.
6. Open `supabase/migrations/20261020000000_question_classification_elements.sql` and run its **entire contents** in Supabase Dashboard → SQL Editor. Run this new migration **once** after your previous migrations. Do not rerun old migrations.
7. Redeploy the Vercel frontend. **No Supabase Edge Function or Google Apps Script redeployment is required.**

**Recommended order:** Deploy the SQL migration before using the new Add question form in production. The rest of the application continues to work during rollout.

## Verify with disposable test data

1. Go to Admin → Question Bank → Add question. Select HR (or any other domain).
2. Select **Business Process** under Domain Element.
3. Select **Human Resources** under Process Category. Note that the old process type is inferred as **Support**.
4. Select **People** under Transformation / Change Element, optionally choose or add a subprocess, fill in the assessment question, and save.
5. Edit that question and confirm both selections are retained. Use Preview client card.
6. Create a *custom* Domain Element and a *custom* Transformation / Change Element using the + Other links. Verify they appear in the lists for a question in a different assessment domain.
7. Start a fresh client assessment and confirm the new question displays its classification labels, while an existing assessment retains the old question snapshot. Verify scoring and email notifications still work.
8. Edit an **old question** whose new element fields are blank. Saving remains permitted without retroactively assigning unverified classifications.

## Permissions, privacy and existing data

The migration adds only `public.question_classification_options` and a question-bank validation trigger. The default values are inserted with `ON CONFLICT DO NOTHING`; existing data is not modified. The new table uses Row Level Security: only **active administrators** can read/add options. Direct API requests from client accounts cannot modify these lists.

All existing assessment-domain and process-type tables remain unchanged. Existing client assignments, reports, and question IDs are preserved. The migration does **not** backfill classifications; doing so could invent information about prior questions.

No environment variables, tokens, passwords, email addresses, or other private data are included in the patch.

## Limitations and recovery

- This implementation allows **adding** reusable options; it does not add renaming/deletion, because changing historical labels can be misleading.
- Live SQL/RLS and email workflows must be verified in your Supabase/Vercel environments. TypeScript and patch validation were performed on the reconstructed project; the Vitest/Vite test runner in this environment is blocked by the uploaded macOS-native Rollup dependency.
- If `git apply --check` fails, do **not** force-apply or use `--unidiff-zero`; ask for a patch matched to your latest source.
