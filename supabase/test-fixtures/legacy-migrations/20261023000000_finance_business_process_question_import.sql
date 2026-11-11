-- TSG Finance & Accounting / Business Process question import.
-- Source: user-provided Finance & Accounting Markdown list (79 rows).
-- Requires the 20261020000000 classification migration; compatible with the
-- later HR workbook import and optional consultation/analytics enhancements.
-- IMPORTANT: The source does NOT assign POPIT dimensions or subprocesses.
-- The explicit "Unclassified" change element is a truthful placeholder, NOT POPIT Process.
-- The legacy process type is "support" solely to satisfy the existing process catalog relationship.
-- New Business Assessments use these questions; existing assessment snapshots,
-- saved responses, reports, and notification records are NEVER rewritten.
-- Rollback on error: one transaction. Run only after taking a restorable database backup.

BEGIN;

CREATE TEMP TABLE tsg_finance_import_rows (
 ordinal integer PRIMARY KEY CHECK (ordinal BETWEEN 1 AND 79),
 question_id text NOT NULL UNIQUE,
 business_process text NOT NULL,
 question_text text NOT NULL
) ON COMMIT DROP;

INSERT INTO pg_temp.tsg_finance_import_rows (ordinal,question_id,business_process,question_text)
VALUES
  (1,'FIN-BP-001','Journal entry processing','Are journals authorized, supported, and posted to the correct ledger and period?'),
  (2,'FIN-BP-002','Accruals and deferrals','Is accruals and deferrals documented, controlled, measured and consistently executed?'),
  (3,'FIN-BP-003','G/L reconciliation','Is g/l reconciliation documented, controlled, measured and consistently executed?'),
  (4,'FIN-BP-004','Ledger and parallel accounting','Is ledger and parallel accounting documented, controlled, measured and consistently executed?'),
  (5,'FIN-BP-005','Supplier invoice processing','Are invoice approvals, duplicate checks, and three-way matching effective?'),
  (6,'FIN-BP-006','Payment runs and approvals','Are payment proposals reviewed and bank detail changes independently controlled?'),
  (7,'FIN-BP-007','Supplier account reconciliation','Is supplier account reconciliation documented, controlled, measured and consistently executed?'),
  (8,'FIN-BP-008','AP aging and exceptions','Is ap aging and exceptions documented, controlled, measured and consistently executed?'),
  (9,'FIN-BP-009','Customer invoice accounting','Is customer invoice accounting documented, controlled, measured and consistently executed?'),
  (10,'FIN-BP-010','Cash application','Are incoming receipts matched promptly with minimal unapplied cash?'),
  (11,'FIN-BP-011','Dunning and collections','Is dunning and collections documented, controlled, measured and consistently executed?'),
  (12,'FIN-BP-012','AR aging and reconciliation','Is ar aging and reconciliation documented, controlled, measured and consistently executed?'),
  (13,'FIN-BP-013','Asset acquisition and capitalization','Is asset acquisition and capitalization documented, controlled, measured and consistently executed?'),
  (14,'FIN-BP-014','Depreciation runs','Is depreciation runs documented, controlled, measured and consistently executed?'),
  (15,'FIN-BP-015','Transfers and impairment','Is transfers and impairment documented, controlled, measured and consistently executed?'),
  (16,'FIN-BP-016','Asset retirement and reconciliation','Is asset retirement and reconciliation documented, controlled, measured and consistently executed?'),
  (17,'FIN-BP-017','Bank account administration','Is bank account administration documented, controlled, measured and consistently executed?'),
  (18,'FIN-BP-018','Electronic bank statements','Is electronic bank statements documented, controlled, measured and consistently executed?'),
  (19,'FIN-BP-019','Bank reconciliation','Is bank reconciliation documented, controlled, measured and consistently executed?'),
  (20,'FIN-BP-020','Debt and investments','Is debt and investments documented, controlled, measured and consistently executed?'),
  (21,'FIN-BP-021','FX and hedging','Is fx and hedging documented, controlled, measured and consistently executed?'),
  (22,'FIN-BP-022','Counterparty risk management','Is counterparty risk management documented, controlled, measured and consistently executed?'),
  (23,'FIN-BP-023','Cash position reporting','Is cash position reporting documented, controlled, measured and consistently executed?'),
  (24,'FIN-BP-024','Liquidity forecasting','Is liquidity forecasting documented, controlled, measured and consistently executed?'),
  (25,'FIN-BP-025','Cash pooling and funding','Is cash pooling and funding documented, controlled, measured and consistently executed?'),
  (26,'FIN-BP-026','Period close orchestration','Are close tasks assigned, evidenced, monitored and completed on schedule?'),
  (27,'FIN-BP-027','Foreign currency valuation','Is foreign currency valuation documented, controlled, measured and consistently executed?'),
  (28,'FIN-BP-028','Subledger reconciliation','Is subledger reconciliation documented, controlled, measured and consistently executed?'),
  (29,'FIN-BP-029','Year-end close','Is year-end close documented, controlled, measured and consistently executed?'),
  (30,'FIN-BP-030','Statutory statements','Is statutory statements documented, controlled, measured and consistently executed?'),
  (31,'FIN-BP-031','Management financial reports','Is management financial reports documented, controlled, measured and consistently executed?'),
  (32,'FIN-BP-032','Financial statement mapping','Is financial statement mapping documented, controlled, measured and consistently executed?'),
  (33,'FIN-BP-033','Indirect tax determination','Is indirect tax determination documented, controlled, measured and consistently executed?'),
  (34,'FIN-BP-034','Withholding tax','Is withholding tax documented, controlled, measured and consistently executed?'),
  (35,'FIN-BP-035','Tax reconciliation and reporting','Is tax reconciliation and reporting documented, controlled, measured and consistently executed?'),
  (36,'FIN-BP-036','Cross-company postings','Is cross-company postings documented, controlled, measured and consistently executed?'),
  (37,'FIN-BP-037','Intercompany reconciliation','Is intercompany reconciliation documented, controlled, measured and consistently executed?'),
  (38,'FIN-BP-038','Intercompany settlement','Is intercompany settlement documented, controlled, measured and consistently executed?'),
  (39,'FIN-BP-039','Credit limit administration','Is credit limit administration documented, controlled, measured and consistently executed?'),
  (40,'FIN-BP-040','Credit exposure monitoring','Is credit exposure monitoring documented, controlled, measured and consistently executed?'),
  (41,'FIN-BP-041','Credit reviews','Is credit reviews documented, controlled, measured and consistently executed?'),
  (42,'FIN-BP-042','Collections strategy','Is collections strategy documented, controlled, measured and consistently executed?'),
  (43,'FIN-BP-043','Overdue follow-up','Is overdue follow-up documented, controlled, measured and consistently executed?'),
  (44,'FIN-BP-044','Collection performance','Is collection performance documented, controlled, measured and consistently executed?'),
  (45,'FIN-BP-045','Dispute case handling','Is dispute case handling documented, controlled, measured and consistently executed?'),
  (46,'FIN-BP-046','Deduction investigation','Is deduction investigation documented, controlled, measured and consistently executed?'),
  (47,'FIN-BP-047','Dispute resolution','Is dispute resolution documented, controlled, measured and consistently executed?'),
  (48,'FIN-BP-048','Consolidation data collection','Is consolidation data collection documented, controlled, measured and consistently executed?'),
  (49,'FIN-BP-049','Intercompany elimination','Is intercompany elimination documented, controlled, measured and consistently executed?'),
  (50,'FIN-BP-050','Group reporting','Is group reporting documented, controlled, measured and consistently executed?'),
  (51,'FIN-BP-051','Exchange rate governance','Is exchange rate governance documented, controlled, measured and consistently executed?'),
  (52,'FIN-BP-052','Currency valuation','Is currency valuation documented, controlled, measured and consistently executed?'),
  (53,'FIN-BP-053','FX gain and loss reconciliation','Is fx gain and loss reconciliation documented, controlled, measured and consistently executed?'),
  (54,'FIN-BP-054','Ledger-specific accounting','Is ledger-specific accounting documented, controlled, measured and consistently executed?'),
  (55,'FIN-BP-055','Accounting principle adjustments','Is accounting principle adjustments documented, controlled, measured and consistently executed?'),
  (56,'FIN-BP-056','Expense claims','Is expense claims documented, controlled, measured and consistently executed?'),
  (57,'FIN-BP-057','Employee reimbursements','Is employee reimbursements documented, controlled, measured and consistently executed?'),
  (58,'FIN-BP-058','Travel advances','Is travel advances documented, controlled, measured and consistently executed?'),
  (59,'FIN-BP-059','Project cost capture','Is project cost capture documented, controlled, measured and consistently executed?'),
  (60,'FIN-BP-060','WIP and capitalization','Is wip and capitalization documented, controlled, measured and consistently executed?'),
  (61,'FIN-BP-061','Project settlement','Is project settlement documented, controlled, measured and consistently executed?'),
  (62,'FIN-BP-062','Revenue contract assessment','Is revenue contract assessment documented, controlled, measured and consistently executed?'),
  (63,'FIN-BP-063','Revenue recognition','Is revenue recognition documented, controlled, measured and consistently executed?'),
  (64,'FIN-BP-064','Deferred revenue reconciliation','Is deferred revenue reconciliation documented, controlled, measured and consistently executed?'),
  (65,'FIN-BP-065','Lease contract setup','Is lease contract setup documented, controlled, measured and consistently executed?'),
  (66,'FIN-BP-066','ROU asset and liability accounting','Is rou asset and liability accounting documented, controlled, measured and consistently executed?'),
  (67,'FIN-BP-067','Lease remeasurement','Is lease remeasurement documented, controlled, measured and consistently executed?'),
  (68,'FIN-BP-068','Segregation of duties','Are incompatible financial roles identified, mitigated and periodically reviewed?'),
  (69,'FIN-BP-069','Approval and posting controls','Is approval and posting controls documented, controlled, measured and consistently executed?'),
  (70,'FIN-BP-070','Audit trail monitoring','Is audit trail monitoring documented, controlled, measured and consistently executed?'),
  (71,'FIN-BP-071','Payment file generation','Is payment file generation documented, controlled, measured and consistently executed?'),
  (72,'FIN-BP-072','Payment exceptions','Is payment exceptions documented, controlled, measured and consistently executed?'),
  (73,'FIN-BP-073','Receipt matching','Is receipt matching documented, controlled, measured and consistently executed?'),
  (74,'FIN-BP-074','Procure-to-pay MM/FI','Is procure-to-pay mm/fi documented, controlled, measured and consistently executed?'),
  (75,'FIN-BP-075','Order-to-cash SD/FI','Is order-to-cash sd/fi documented, controlled, measured and consistently executed?'),
  (76,'FIN-BP-076','Payroll and external interfaces','Is payroll and external interfaces documented, controlled, measured and consistently executed?'),
  (77,'FIN-BP-077','Budget-to-actual reporting','Is budget-to-actual reporting documented, controlled, measured and consistently executed?'),
  (78,'FIN-BP-078','Cost allocations','Is cost allocations documented, controlled, measured and consistently executed?'),
  (79,'FIN-BP-079','Profitability reporting','Is profitability reporting documented, controlled, measured and consistently executed?');

-- Preflight: block invalid/ambiguous data BEFORE persistent writes or retirement.
DO $preflight$
BEGIN
 IF (SELECT count(*) FROM pg_temp.tsg_finance_import_rows) <> 79 THEN
   RAISE EXCEPTION 'Expected exactly 79 Finance questions';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_finance_import_rows GROUP BY lower(btrim(business_process)) HAVING count(*) > 1) THEN
   RAISE EXCEPTION 'Duplicate Finance business process names';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_finance_import_rows GROUP BY lower(btrim(question_text)) HAVING count(*) > 1) THEN
   RAISE EXCEPTION 'Duplicate Finance questions in the source';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id='finance' AND active) THEN
   RAISE EXCEPTION 'Finance & Accounting must be an active assessment domain';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.process_types WHERE id='support') THEN
   RAISE EXCEPTION 'Legacy Support process type is missing';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.question_classification_options
   WHERE kind='domain_element' AND id='business-process' AND label='Business Process') THEN
   RAISE EXCEPTION 'Apply the Domain Element classification migration before importing';
 END IF;
 IF EXISTS (SELECT 1 FROM public.question_classification_options
   WHERE kind='change_element' AND (id='unclassified' AND label <> 'Unclassified'
     OR lower(btrim(label))='unclassified' AND id <> 'unclassified')) THEN
   RAISE EXCEPTION 'An incompatible Unclassified change element already exists';
 END IF;
 IF EXISTS (
   SELECT 1 FROM pg_temp.tsg_finance_import_rows r JOIN public.question_bank q ON q.id=r.question_id
   WHERE coalesce(q.content->>'importBatch','') <> 'tsg-finance-business-process-20261020'
 ) THEN RAISE EXCEPTION 'Question ID collision with a non-Finance-import record'; END IF;
 IF EXISTS (
   SELECT 1 FROM public.question_bank dependent
   WHERE dependent.active AND dependent.content->>'domain' <> 'finance'
     AND EXISTS (
       SELECT 1 FROM jsonb_array_elements(coalesce(dependent.content->'conditionalRules','[]'::jsonb)) AS rule(item)
       JOIN public.question_bank source_q ON source_q.id=(rule.item->>'questionId')
       WHERE source_q.active AND source_q.content->>'domain'='finance'
         AND NOT EXISTS(SELECT 1 FROM pg_temp.tsg_finance_import_rows r WHERE r.question_id=source_q.id)
     )
 ) THEN
   RAISE EXCEPTION 'A live question outside Finance depends on an old Finance question. Resolve the dependency first.';
 END IF;
END;
$preflight$;

-- The supplied list has no POPIT mapping: create an explicitly unclassified
-- option instead of assigning unsupported People/Organization/Process/etc labels.
INSERT INTO public.question_classification_options(kind,id,label,description,position)
VALUES('change_element','unclassified','Unclassified',
 'Transformation / Change Element was not supplied by the source; consultant classification needed.',99)
ON CONFLICT(kind,id) DO NOTHING;

-- One reusable Business Process category per source row. Use stable IDs,
-- preserving the legacy process-catalog structure (type_id=Support).
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT 'tsg-fin-bp-' || lpad(r.ordinal::text,3,'0'),'support',NULL,r.business_process,
 'Finance & Accounting business process. Review its controls, execution, documentation and performance.',
 'Describe how this process is carried out, monitored and evidenced in the organization.'
FROM pg_temp.tsg_finance_import_rows r
ON CONFLICT(id) DO NOTHING;

DO $validate_processes$
BEGIN
 IF EXISTS (
   SELECT 1 FROM pg_temp.tsg_finance_import_rows r
   LEFT JOIN public.process_catalog p ON p.id='tsg-fin-bp-' || lpad(r.ordinal::text,3,'0')
   WHERE p.id IS NULL OR p.parent_id IS NOT NULL OR p.type_id<>'support'
     OR p.name IS DISTINCT FROM r.business_process
 ) THEN RAISE EXCEPTION 'Finance Business Process ID collision; no existing category was overwritten'; END IF;
END;
$validate_processes$;

-- Existing question rows (if any) are deliberately NOT overwritten on a rerun.
-- New questions are Detailed-only (the product's single Business Assessment).
WITH next_position AS (SELECT coalesce(max(position),-1)+1 AS starting FROM public.question_bank)
INSERT INTO public.question_bank(id,content,position,active)
SELECT r.question_id,
 jsonb_build_object(
   'id',r.question_id,
   'domain','finance',
   'subcategory',r.business_process,
   'question',r.question_text,
   'responseType','maturity',
   'weight',1,
   'quickAssessment',false,
   'detailedAssessment',true,
   'required',true,
   'allowComments',true,
   'notApplicableAllowed',true,
   'scoringRule','standard',
   'processTypeId','support',
   'processCategoryId','tsg-fin-bp-' || lpad(r.ordinal::text,3,'0'),
   'processCategoryName',r.business_process,
   'domainElementId','business-process',
   'domainElementName','Business Process',
   'transformationElementId','unclassified',
   'transformationElementName','Unclassified',
   'classificationNeedsReview',true,
   'importBatch','tsg-finance-business-process-20261020',
   'sourceDataset','TSG Finance & Accounting Business Process questions'
 ), p.starting + r.ordinal - 1, true
FROM pg_temp.tsg_finance_import_rows r CROSS JOIN next_position p
ON CONFLICT(id) DO NOTHING;

DO $confirm_import$
BEGIN
 IF (SELECT count(*) FROM public.question_bank q JOIN pg_temp.tsg_finance_import_rows r
   ON q.id=r.question_id WHERE q.content->>'importBatch'='tsg-finance-business-process-20261020') <> 79 THEN
   RAISE EXCEPTION 'Not all 79 Finance questions were created; transaction rolled back';
 END IF;
 IF EXISTS (
   SELECT 1 FROM public.question_bank q JOIN pg_temp.tsg_finance_import_rows r ON q.id=r.question_id
   WHERE q.content->>'domain' <> 'finance' OR q.content->>'domainElementId'<>'business-process'
     OR q.content->>'processCategoryId' <> 'tsg-fin-bp-' || lpad(r.ordinal::text,3,'0')
 ) THEN RAISE EXCEPTION 'Imported Finance question mapping conflict'; END IF;
END;
$confirm_import$;

-- Retire older active Finance question-bank entries (including custom entries)
-- without deleting anything. Their historical snapshots and responses remain intact.
UPDATE public.question_bank q SET active=false,updated_at=now()
WHERE q.active AND q.content->>'domain'='finance'
  AND NOT EXISTS (SELECT 1 FROM pg_temp.tsg_finance_import_rows r WHERE r.question_id=q.id);

COMMIT;
