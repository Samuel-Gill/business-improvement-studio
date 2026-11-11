-- Finance & Accounting -> Master Data: 13 areas, 40 Data Objects, 40 assessment questions.
-- Additive migration AFTER 20261023000000_finance_business_process_question_import.sql.
-- Existing Finance Business Process questions (79), HR questions, snapshots and reports are not modified.
BEGIN;

-- A Data Object is a real, reusable taxonomy dimension (not a subprocess).
CREATE TABLE IF NOT EXISTS public.master_data_objects (
  id text PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9-]{1,79}$'),
  domain_id text NOT NULL REFERENCES public.assessment_domains(id),
  category_id text NOT NULL REFERENCES public.process_catalog(id),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 120),
  description text NOT NULL DEFAULT '' CHECK (length(description)<=1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS tsg_master_data_object_unique_name
  ON public.master_data_objects (domain_id,category_id,lower(btrim(name)));
CREATE INDEX IF NOT EXISTS tsg_master_data_object_lookup
  ON public.master_data_objects (domain_id,category_id);
ALTER TABLE public.master_data_objects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.master_data_objects FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.master_data_objects TO authenticated;
DROP POLICY IF EXISTS "tsg master data objects admin read" ON public.master_data_objects;
CREATE POLICY "tsg master data objects admin read" ON public.master_data_objects
  FOR SELECT TO authenticated USING ((SELECT private.is_admin()));
DROP POLICY IF EXISTS "tsg master data objects admin insert" ON public.master_data_objects;
CREATE POLICY "tsg master data objects admin insert" ON public.master_data_objects
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_admin()));

-- Prevent administrator-created objects from being attached to child processes or
-- to a Finance Business Process instead of a Master Data Area.
CREATE OR REPLACE FUNCTION private.validate_tsg_master_data_catalog() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE category public.process_catalog%rowtype;
BEGIN
  SELECT * INTO category FROM public.process_catalog WHERE id=new.category_id;
  IF category.id IS NULL OR category.parent_id IS NOT NULL
     OR NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id=new.domain_id AND active)
     OR (new.domain_id='finance' AND new.category_id NOT LIKE 'tsg-fin-md-area-%') THEN
    RAISE EXCEPTION 'Data Object requires an active domain and a valid root Master Data Area';
  END IF;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_tsg_master_data_catalog() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS validate_tsg_master_data_catalog ON public.master_data_objects;
CREATE TRIGGER validate_tsg_master_data_catalog BEFORE INSERT OR UPDATE
 ON public.master_data_objects FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_master_data_catalog();

-- Validation happens at the DB boundary on new/edited question rows only.
-- Legacy unclassified questions remain editable; only new Finance Master Data
-- questions require a valid Data Object.
CREATE OR REPLACE FUNCTION private.validate_tsg_master_data_object() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE obj public.master_data_objects%rowtype;
BEGIN
  IF NULLIF(new.content->>'dataObjectId','') IS NOT NULL THEN
    SELECT * INTO obj FROM public.master_data_objects WHERE id=new.content->>'dataObjectId';
    IF obj.id IS NULL OR obj.domain_id IS DISTINCT FROM new.content->>'domain'
       OR obj.category_id IS DISTINCT FROM new.content->>'processCategoryId'
       OR new.content->>'domainElementId' IS DISTINCT FROM 'master-data'
       OR obj.name IS DISTINCT FROM new.content->>'dataObjectName' THEN
      RAISE EXCEPTION 'Data Object must match the selected Master Data Area and frozen label';
    END IF;
  ELSIF tg_op='INSERT' AND new.content->>'domain'='finance'
       AND new.content->>'domainElementId'='master-data' THEN
    RAISE EXCEPTION 'New Finance Master Data questions require a Data Object';
  END IF;
  RETURN new;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_tsg_master_data_object() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS validate_tsg_master_data_object ON public.question_bank;
CREATE TRIGGER validate_tsg_master_data_object BEFORE INSERT OR UPDATE OF content
  ON public.question_bank FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_master_data_object();

-- The source workbook has 40 Data Object rows and NO Assessment Question or POPIT column.
-- Questions below are newly authored and designed to assess data quality and controls.
-- POPIT = Information is an explicit consultant assessment design choice, not a source assertion.
CREATE TEMP TABLE tsg_finance_master_data_import (
  ordinal integer PRIMARY KEY,
  question_id text NOT NULL,
  area_id text NOT NULL,
  area_name text NOT NULL,
  object_id text NOT NULL,
  object_name text NOT NULL,
  question_text text NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.tsg_finance_master_data_import VALUES
  (1, 'FIN-MD-001', 'tsg-fin-md-area-01', 'General Ledger', 'tsg-fin-md-object-001', 'G/L account', 'How consistently are G/L accounts governed with approved descriptions, account ownership, posting controls, and periodic reviews of obsolete or duplicate accounts?'),
  (2, 'FIN-MD-002', 'tsg-fin-md-area-01', 'General Ledger', 'tsg-fin-md-object-002', 'Chart of accounts', 'How effectively is the chart of accounts standardized and controlled so account definitions support accurate postings and consistent financial reporting?'),
  (3, 'FIN-MD-003', 'tsg-fin-md-area-01', 'General Ledger', 'tsg-fin-md-object-003', 'G/L company-code view', 'How reliably are company-code-specific G/L account settings, including reconciliation, tax, and field-status controls, validated and maintained?'),
  (4, 'FIN-MD-004', 'tsg-fin-md-area-01', 'General Ledger', 'tsg-fin-md-object-004', 'Account group', 'How consistently are account groups and their permitted account ranges, field requirements, and approval rules governed to prevent incorrect account setup?'),
  (5, 'FIN-MD-005', 'tsg-fin-md-area-02', 'Business Partner - Supplier', 'tsg-fin-md-object-005', 'Supplier BP general data', 'How reliably are supplier business partner identity, address, tax, and contact details verified for accuracy, completeness, and duplication before activation?'),
  (6, 'FIN-MD-006', 'tsg-fin-md-area-02', 'Business Partner - Supplier', 'tsg-fin-md-object-006', 'Supplier company-code view', 'How effectively are supplier company-code settings, including payment terms, reconciliation accounts, and payment blocks, validated and independently approved?'),
  (7, 'FIN-MD-007', 'tsg-fin-md-area-02', 'Business Partner - Supplier', 'tsg-fin-md-object-007', 'Supplier purchasing view', 'How consistently are supplier purchasing attributes, including purchasing organization assignments and order currencies, maintained across procurement and finance?'),
  (8, 'FIN-MD-008', 'tsg-fin-md-area-02', 'Business Partner - Supplier', 'tsg-fin-md-object-008', 'Supplier bank details', 'How effectively are changes to supplier bank details independently verified, approved, logged, and monitored to prevent erroneous or fraudulent payments?'),
  (9, 'FIN-MD-009', 'tsg-fin-md-area-03', 'Business Partner - Customer', 'tsg-fin-md-object-009', 'Customer BP general data', 'How reliably are customer business partner identity, address, tax, and contact data validated, deduplicated, and periodically reviewed?'),
  (10, 'FIN-MD-010', 'tsg-fin-md-area-03', 'Business Partner - Customer', 'tsg-fin-md-object-010', 'Customer company-code view', 'How consistently are customer company-code financial settings, including reconciliation accounts, payment terms, and dunning data, approved and maintained?'),
  (11, 'FIN-MD-011', 'tsg-fin-md-area-03', 'Business Partner - Customer', 'tsg-fin-md-object-011', 'Customer sales-area view', 'How accurately are customer sales-area details, partner roles, billing settings, and finance-relevant attributes synchronized across sales and accounting?'),
  (12, 'FIN-MD-012', 'tsg-fin-md-area-03', 'Business Partner - Customer', 'tsg-fin-md-object-012', 'Customer bank details', 'How consistently are customer bank and refund-payment details validated, access-controlled, and monitored for unauthorized changes?'),
  (13, 'FIN-MD-013', 'tsg-fin-md-area-04', 'Bank', 'tsg-fin-md-object-013', 'Bank master', 'How reliably are bank master identifiers, routing details, and institution records validated against authoritative information and checked for duplicates?'),
  (14, 'FIN-MD-014', 'tsg-fin-md-area-04', 'Bank', 'tsg-fin-md-object-014', 'House bank', 'How effectively are house bank records maintained with clear ownership, approved configuration, and regular reconciliation to authorized banking relationships?'),
  (15, 'FIN-MD-015', 'tsg-fin-md-area-04', 'Bank', 'tsg-fin-md-object-015', 'House bank account', 'How consistently are house bank account identifiers, currencies, signatories, and payment configurations verified and updated under controlled approval?'),
  (16, 'FIN-MD-016', 'tsg-fin-md-area-04', 'Bank', 'tsg-fin-md-object-016', 'Bank account master', 'How reliably are bank account master records reconciled to bank confirmations, ownership documentation, and approved account lifecycle changes?'),
  (17, 'FIN-MD-017', 'tsg-fin-md-area-05', 'Asset Accounting', 'tsg-fin-md-object-017', 'Fixed asset master', 'How consistently are fixed asset master records created with accurate descriptions, useful lives, depreciation methods, cost assignments, and supporting approvals?'),
  (18, 'FIN-MD-018', 'tsg-fin-md-area-05', 'Asset Accounting', 'tsg-fin-md-object-018', 'Asset class', 'How effectively are asset class definitions governed so capitalization thresholds, account determination, and depreciation rules remain consistent?'),
  (19, 'FIN-MD-019', 'tsg-fin-md-area-05', 'Asset Accounting', 'tsg-fin-md-object-019', 'Asset subnumber', 'How reliably are asset subnumbers used and maintained to distinguish significant components, improvements, and disposals without duplicate or incomplete records?'),
  (20, 'FIN-MD-020', 'tsg-fin-md-area-06', 'Treasury', 'tsg-fin-md-object-020', 'Counterparty business partner', 'How accurately are treasury counterparty records maintained with validated legal identity, settlement instructions, and relevant counterparty-risk information?'),
  (21, 'FIN-MD-021', 'tsg-fin-md-area-06', 'Treasury', 'tsg-fin-md-object-021', 'Security master', 'How consistently are security master records validated for identifiers, instrument terms, currencies, maturity dates, and reliable valuation sources?'),
  (22, 'FIN-MD-022', 'tsg-fin-md-area-06', 'Treasury', 'tsg-fin-md-object-022', 'Financial instrument reference', 'How reliably are financial instrument reference attributes, including rates, dates, payment schedules, and accounting classifications, controlled and reconciled?'),
  (23, 'FIN-MD-023', 'tsg-fin-md-area-07', 'Credit Management', 'tsg-fin-md-object-023', 'Credit profile', 'How accurately are customer credit profiles maintained with documented credit ownership, risk ratings, and timely updates based on current evidence?'),
  (24, 'FIN-MD-024', 'tsg-fin-md-area-07', 'Credit Management', 'tsg-fin-md-object-024', 'Credit segment data', 'How consistently are credit segment assignments and exposure-related data kept accurate and aligned with approved credit policies?'),
  (25, 'FIN-MD-025', 'tsg-fin-md-area-07', 'Credit Management', 'tsg-fin-md-object-025', 'Credit limit', 'How effectively are customer credit limits supported by documented authorization, current financial analysis, periodic review, and controlled changes?'),
  (26, 'FIN-MD-026', 'tsg-fin-md-area-08', 'Controlling Integration', 'tsg-fin-md-object-026', 'Cost center', 'How reliably are cost center master records maintained with correct organizational ownership, validity dates, responsible managers, and allocation attributes?'),
  (27, 'FIN-MD-027', 'tsg-fin-md-area-08', 'Controlling Integration', 'tsg-fin-md-object-027', 'Profit center', 'How consistently are profit center definitions, hierarchies, and assignments validated to support accurate management and financial reporting?'),
  (28, 'FIN-MD-028', 'tsg-fin-md-area-08', 'Controlling Integration', 'tsg-fin-md-object-028', 'Internal order', 'How effectively are internal order master records classified, assigned to responsible owners, and managed through creation, settlement, and closure?'),
  (29, 'FIN-MD-029', 'tsg-fin-md-area-08', 'Controlling Integration', 'tsg-fin-md-object-029', 'Activity type', 'How reliably are activity type definitions, units of measure, and costing attributes maintained to support accurate activity allocation?'),
  (30, 'FIN-MD-030', 'tsg-fin-md-area-09', 'Project Integration', 'tsg-fin-md-object-030', 'Project definition', 'How consistently are project definition records governed for responsible ownership, reporting attributes, planned dates, and integration with financial controls?'),
  (31, 'FIN-MD-031', 'tsg-fin-md-area-09', 'Project Integration', 'tsg-fin-md-object-031', 'WBS element', 'How accurately are work breakdown structure elements created and maintained with valid hierarchies, budget ownership, settlement rules, and cost assignments?'),
  (32, 'FIN-MD-032', 'tsg-fin-md-area-10', 'Intercompany', 'tsg-fin-md-object-032', 'Trading partner assignment', 'How effectively are trading partner identifiers kept complete and consistent across entities to support reliable intercompany elimination and reconciliation?'),
  (33, 'FIN-MD-033', 'tsg-fin-md-area-10', 'Intercompany', 'tsg-fin-md-object-033', 'Intercompany customer/supplier BP', 'How reliably are intercompany customer and supplier business partner relationships synchronized, reconciled, and maintained across participating legal entities?'),
  (34, 'FIN-MD-034', 'tsg-fin-md-area-11', 'Group Reporting', 'tsg-fin-md-object-034', 'Consolidation unit', 'How consistently are consolidation unit records mapped to valid legal entities, currencies, ownership structures, and financial reporting requirements?'),
  (35, 'FIN-MD-035', 'tsg-fin-md-area-11', 'Group Reporting', 'tsg-fin-md-object-035', 'Consolidation group', 'How effectively are consolidation group structures, membership periods, and ownership relationships controlled and kept current for group reporting?'),
  (36, 'FIN-MD-036', 'tsg-fin-md-area-11', 'Group Reporting', 'tsg-fin-md-object-036', 'Financial statement item', 'How reliably are financial statement item mappings, hierarchies, and accounting attributes maintained to ensure complete and consistent consolidated results?'),
  (37, 'FIN-MD-037', 'tsg-fin-md-area-12', 'Lease Accounting', 'tsg-fin-md-object-037', 'Lease contract', 'How consistently are lease contract master records maintained with verified terms, commencement dates, payment schedules, and approvals for accounting?'),
  (38, 'FIN-MD-038', 'tsg-fin-md-area-12', 'Lease Accounting', 'tsg-fin-md-object-038', 'Leased object reference', 'How accurately are leased object references associated with the correct lease agreements, assets, locations, and accounting records throughout their lifecycle?'),
  (39, 'FIN-MD-039', 'tsg-fin-md-area-13', 'Employee Expenses', 'tsg-fin-md-object-039', 'Employee BP reference', 'How reliably are employee business partner references created, deduplicated, and synchronized with approved HR and expense-management records?'),
  (40, 'FIN-MD-040', 'tsg-fin-md-area-13', 'Employee Expenses', 'tsg-fin-md-object-040', 'Employee payment details', 'How consistently are employee payment details protected, independently verified on change, and periodically reviewed to prevent incorrect reimbursements?');

DO $preflight$
BEGIN
  IF (SELECT count(*) FROM pg_temp.tsg_finance_master_data_import) <> 40
    OR (SELECT count(DISTINCT area_id) FROM pg_temp.tsg_finance_master_data_import) <> 13
    OR (SELECT count(DISTINCT object_id) FROM pg_temp.tsg_finance_master_data_import) <> 40
    OR (SELECT count(DISTINCT lower(btrim(object_name))) FROM pg_temp.tsg_finance_master_data_import) <> 40
    OR (SELECT count(DISTINCT question_id) FROM pg_temp.tsg_finance_master_data_import) <> 40 THEN
    RAISE EXCEPTION 'Master Data source integrity check failed (40 objects / 13 areas required)';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_temp.tsg_finance_master_data_import GROUP BY area_id HAVING count(DISTINCT area_name)>1) THEN
    RAISE EXCEPTION 'The same Master Data Area ID has conflicting names';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id='finance' AND active) THEN
    RAISE EXCEPTION 'Finance & Accounting is not an active domain';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.process_types WHERE id='support') THEN
    RAISE EXCEPTION 'The legacy Support process type is required by the existing process catalog';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.question_classification_options WHERE kind='domain_element' AND id='master-data' AND label='Master Data')
    OR NOT EXISTS (SELECT 1 FROM public.question_classification_options WHERE kind='change_element' AND id='information' AND label='Information') THEN
    RAISE EXCEPTION 'Master Data and Information classification options must be installed first';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_temp.tsg_finance_master_data_import r
    JOIN public.question_bank q ON q.id=r.question_id
    WHERE q.content->>'importBatch' IS DISTINCT FROM 'tsg-finance-master-data-20261020'
  ) THEN RAISE EXCEPTION 'Master Data question ID collision — no existing questions changed'; END IF;
END;
$preflight$;

INSERT INTO public.process_catalog (id,type_id,parent_id,name,description,example)
SELECT DISTINCT r.area_id,'support',NULL,r.area_name,
 'Finance & Accounting Master Data Area. Data Objects are separately classified.',
 'Assess the governance and quality of the related financial master data.'
FROM pg_temp.tsg_finance_master_data_import r
ON CONFLICT (id) DO NOTHING;

DO $check_areas$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_temp.tsg_finance_master_data_import r
    LEFT JOIN public.process_catalog p ON p.id=r.area_id
    WHERE p.id IS NULL OR p.name IS DISTINCT FROM r.area_name OR p.parent_id IS NOT NULL OR p.type_id<>'support'
  ) THEN RAISE EXCEPTION 'A Master Data Area ID already exists with incompatible attributes'; END IF;
END;
$check_areas$;

INSERT INTO public.master_data_objects (id,domain_id,category_id,name,description)
SELECT r.object_id,'finance',r.area_id,r.object_name,
 'Finance & Accounting Master Data Object; accuracy, stewardship and controls.'
FROM pg_temp.tsg_finance_master_data_import r
ON CONFLICT (id) DO NOTHING;

DO $check_objects$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_temp.tsg_finance_master_data_import r
    LEFT JOIN public.master_data_objects o ON o.id=r.object_id
    WHERE o.id IS NULL OR o.domain_id<>'finance' OR o.category_id<>r.area_id OR o.name IS DISTINCT FROM r.object_name
  ) THEN RAISE EXCEPTION 'A Data Object ID already exists with incompatible attributes'; END IF;
END;
$check_objects$;

-- No previous Finance, HR or other questions are retired, updated or removed.
-- An existing imported question is left untouched on re-execution (including admin changes).
WITH next_position AS (SELECT COALESCE(MAX(position),-1)+1 AS start_at FROM public.question_bank)
INSERT INTO public.question_bank(id,content,position,active)
SELECT r.question_id,
  jsonb_build_object(
    'id',r.question_id,
    'domain','finance',
    'subcategory',r.area_name,
    'question',r.question_text,
    'description','Evaluate this data object using documented procedures, sampled records, data quality controls and recent exception evidence.',
    'responseType','maturity',
    'weight',1,
    'quickAssessment',false,
    'detailedAssessment',true,
    'required',true,
    'allowComments',true,
    'notApplicableAllowed',true,
    'scoringRule','standard',
    'processTypeId','support',
    'processCategoryId',r.area_id,
    'processCategoryName',r.area_name,
    'dataObjectId',r.object_id,
    'dataObjectName',r.object_name,
    'domainElementId','master-data',
    'domainElementName','Master Data',
    'transformationElementId','information',
    'transformationElementName','Information',
    'importBatch','tsg-finance-master-data-20261020',
    'sourceWorkbook','MasterData-Finance&Accounting.xlsx'
  ),next_position.start_at+r.ordinal-1,true
FROM pg_temp.tsg_finance_master_data_import r CROSS JOIN next_position
ON CONFLICT(id) DO NOTHING;

DO $verify_import$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_temp.tsg_finance_master_data_import r
    LEFT JOIN public.question_bank q ON q.id=r.question_id
    WHERE q.id IS NULL OR q.content->>'importBatch' <> 'tsg-finance-master-data-20261020'
      OR q.content->>'domain'<>'finance' OR q.content->>'domainElementId'<>'master-data'
      OR q.content->>'processCategoryId'<>r.area_id OR q.content->>'dataObjectId'<>r.object_id
      OR q.content->>'transformationElementId'<>'information'
  ) THEN RAISE EXCEPTION 'Master Data import validation failed; transaction rolled back'; END IF;
END;
$verify_import$;
COMMIT;
