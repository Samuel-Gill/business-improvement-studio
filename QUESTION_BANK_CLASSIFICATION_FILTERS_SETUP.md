# TSG Question Bank — Classification-aware search filters

## Purpose

Replace the Question Bank's legacy **Process Type** filter (Operational / Support / Management) with cascading, user-facing classifications. Process Type itself remains in the Question Editor under Advanced process mapping for compatibility. **No database schema change is made**.

The filter panel now has:

1. Search question IDs, question wording, areas, and Data Objects.
2. Assessment Domain (e.g. Finance & Accounting).
3. Domain Element (Business Process, Master Data, Reporting, custom values, or legacy Unclassified).
4. Business Process / Master Data Area / Reporting Area. Options narrow automatically after selecting Domain and Domain Element.
5. Data Object **only** after selecting the Master Data Domain Element. Options narrow by selected area.
6. Transformation / Change Element (POPIT: People, Organization, Process, Information, Technology, or custom/Unclassified).
7. Question Status (All, Active, Retired, Needs classification review).

Changing Assessment Domain resets Domain Element, category, Data Object and POPIT. Changing Domain Element resets category and Data Object. Changing the category resets Data Object. **Clear filters** restores all choices. Retired legacy questions remain searchable using the Unclassified option.

## Prerequisites

This patch targets the project *after* the Finance Master Data import patch (`20261024000000_finance_master_data_questions.sql`) and GPT Work enhancements. It contains no SQL and does not retire, insert, or update Question Bank data.

## Installation

1. Back up/commit the current project; ensure `.env` files aren't committed.
2. Put `Business_Improvement_Studio_Question_Bank_Classification_Search_Filters.patch` in the project directory.
3. Run:

   ```bash
   git apply --check Business_Improvement_Studio_Question_Bank_Classification_Search_Filters.patch
   git apply Business_Improvement_Studio_Question_Bank_Classification_Search_Filters.patch
   npm run typecheck
   npm test
   npm run build
   ```

4. Start `npm run dev` and open **Admin → Question Bank** to test. Redeploy the frontend to Vercel after local testing succeeds.

**Do not run any new SQL**, Supabase Edge Function deployment, or Google Apps Script changes for these filters. The filter only reads existing question/classification data already retrieved by the page.

## Suggested browser acceptance test

- Choose **Finance & Accounting**: expect all imported Finance questions (currently 119 active in your verified database).
- Choose **Domain Element → Business Process** and **Status → Active**: expect 79 Finance questions.
- Choose **Domain Element → Master Data** and **Status → Active**: expect 40 Finance questions, with the **Data Object** filter visible.
- Choose **Master Data Area → General Ledger**: category and Data Object options should narrow.
- Choose **Data Object → G/L account**: expect the corresponding Finance Master Data question.
- Choose **POPIT → Information** with Master Data: expect the 40 Finance Master Data questions; select Unclassified to examine the Finance Business Process questions.
- Search for **Supplier bank details**: expect a relevant Data Object question even if you haven't selected a category.
- Choose **Status → Retired**, check older Finance questions; they must still exist.
- Click **Clear filters** and ensure the full Question Bank returns.
- Open an existing question to verify Advanced process mapping and existing Edit/Retire/Restore operations still function.
- Verify another domain, such as People & Organization, still lists its questions.

## Data protection and tests

Only the Question Bank frontend page, a standalone pure filtering helper, and focused unit tests are changed. No migrations, assessment snapshots, submissions, scores, PDFs, permissions, or notification functions are modified.

The helper has six focused automated test cases covering cascading filters, Business Process vs Master Data, Data Objects, POPIT, retired/unclassified historical questions, and text search. Run with `npm test` in a fully installed project.

If `git apply --check` fails, do not force the patch. Share the exact error and the current source ZIP so the patch can be rebased.
