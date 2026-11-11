-- Legal & Compliance refresh: source is ONLY Sheet1!E3:H114 from
-- TSG Legal Compliance Assessment Workbook.xlsx (SHA256 868ad44c2ab21b66784849694696e2b2b0d0c3d79b037069e2989c6c3436d75b).
-- 60 Business Process + 48 Master Data questions; no other workbook sheets are imported.
-- Sheet1 labels Master Data's "Domain" as "Data"; map this to the app's existing
-- Legal & Compliance domain and Master Data Domain Element (retain source label).
-- No source subprocesses, POPIT or criticality/weights on Sheet1; do not fabricate them.
-- Governance is a provisional management process type, flagged for admin classification review.
-- The 5 source process questions P001/P003/P005/P007/P009 remain usable in legacy Quick mode.
-- Old Legal questions are ARCHIVED, not deleted. Frozen assessments/reports remain untouched.
-- Safe whether earlier critical-security migrations are installed or not.
BEGIN;

DO $requirements$
BEGIN
 IF to_regclass('public.question_bank') IS NULL
    OR to_regclass('public.process_catalog') IS NULL
    OR to_regclass('public.master_data_objects') IS NULL
    OR to_regclass('public.question_classification_options') IS NULL THEN
   RAISE EXCEPTION 'Apply existing guided assessment and classification migrations first';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id='legal' AND active)
    OR NOT EXISTS(SELECT 1 FROM public.process_types WHERE id='management')
    OR NOT EXISTS(SELECT 1 FROM public.question_classification_options
       WHERE kind='domain_element' AND id='business-process' AND label='Business Process')
    OR NOT EXISTS(SELECT 1 FROM public.question_classification_options
       WHERE kind='domain_element' AND id='master-data' AND label='Master Data') THEN
   RAISE EXCEPTION 'Legal domain, Management process type or Domain Element choices are unavailable';
 END IF;
END;
$requirements$;

-- Keep the imported set, category allocations and retirement selection consistent
-- against concurrent question edits (including direct API calls).
LOCK TABLE public.question_bank,public.process_catalog,public.master_data_objects
  IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tsg_legal_sheet1 (
 ordinal integer PRIMARY KEY CHECK(ordinal BETWEEN 1 AND 108),
 question_id text NOT NULL UNIQUE,
 source_id text NOT NULL UNIQUE,
 source_domain text NOT NULL,
 element_id text NOT NULL CHECK(element_id IN ('business-process','master-data')),
 group_name text NOT NULL,
 category_id text NOT NULL,
 object_id text,
 question_text text NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.tsg_legal_sheet1 VALUES
  (1,'LCP-P001','P001','Legal & Compliance','business-process','Legal Entity Management','tsg-legal-bp-area-01',NULL,'Are entity registrations, ownership and jurisdiction records complete and current?'),
  (2,'LCP-P002','P002','Legal & Compliance','business-process','Legal Entity Management','tsg-legal-bp-area-01',NULL,'Are statutory deadlines and entity changes tracked with accountable owners?'),
  (3,'LCP-P003','P003','Legal & Compliance','business-process','Regulatory Compliance Management','tsg-legal-bp-area-02',NULL,'Is an inventory of applicable regulations maintained by jurisdiction?'),
  (4,'LCP-P004','P004','Legal & Compliance','business-process','Regulatory Compliance Management','tsg-legal-bp-area-02',NULL,'Are regulatory changes assessed and translated into control updates?'),
  (5,'LCP-P005','P005','Legal & Compliance','business-process','Corporate Governance','tsg-legal-bp-area-03',NULL,'Are delegated authorities and approval limits documented and enforced?'),
  (6,'LCP-P006','P006','Legal & Compliance','business-process','Corporate Governance','tsg-legal-bp-area-03',NULL,'Are governance decisions and exceptions recorded and reviewed?'),
  (7,'LCP-P007','P007','Legal & Compliance','business-process','Contract Lifecycle Management','tsg-legal-bp-area-04',NULL,'Are contracts subject to standardized legal review and approval workflows?'),
  (8,'LCP-P008','P008','Legal & Compliance','business-process','Contract Lifecycle Management','tsg-legal-bp-area-04',NULL,'Are obligations, renewals, expirations and terminations actively tracked?'),
  (9,'LCP-P009','P009','Legal & Compliance','business-process','Legal Matter Management','tsg-legal-bp-area-05',NULL,'Are legal cases, claims and disputes recorded with restricted access?'),
  (10,'LCP-P010','P010','Legal & Compliance','business-process','Legal Matter Management','tsg-legal-bp-area-05',NULL,'Are litigation holds, outside counsel costs and milestones monitored?'),
  (11,'LCP-P011','P011','Legal & Compliance','business-process','Enterprise Risk Management','tsg-legal-bp-area-06',NULL,'Are legal and compliance risks evaluated using defined likelihood and impact criteria?'),
  (12,'LCP-P012','P012','Legal & Compliance','business-process','Enterprise Risk Management','tsg-legal-bp-area-06',NULL,'Are mitigation actions assigned and reviewed regularly?'),
  (13,'LCP-P013','P013','Legal & Compliance','business-process','Internal Controls Management','tsg-legal-bp-area-07',NULL,'Are key compliance controls documented with owner and frequency?'),
  (14,'LCP-P014','P014','Legal & Compliance','business-process','Internal Controls Management','tsg-legal-bp-area-07',NULL,'Are controls tested and deficiencies remediated with evidence?'),
  (15,'LCP-P015','P015','Legal & Compliance','business-process','Segregation of Duties','tsg-legal-bp-area-08',NULL,'Are  access conflicts evaluated against an approved SoD ruleset?'),
  (16,'LCP-P016','P016','Legal & Compliance','business-process','Segregation of Duties','tsg-legal-bp-area-08',NULL,'Are unresolved conflicts mitigated and periodically re-certified?'),
  (17,'LCP-P017','P017','Legal & Compliance','business-process','Identity and Access Governance','tsg-legal-bp-area-09',NULL,'Are user access grants approved based on least privilege?'),
  (18,'LCP-P018','P018','Legal & Compliance','business-process','Identity and Access Governance','tsg-legal-bp-area-09',NULL,'Are privileged and emergency accesses reviewed with audit trails?'),
  (19,'LCP-P019','P019','Legal & Compliance','business-process','Audit Management','tsg-legal-bp-area-10',NULL,'Are audit plans risk-based and evidence centrally accessible?'),
  (20,'LCP-P020','P020','Legal & Compliance','business-process','Audit Management','tsg-legal-bp-area-10',NULL,'Are audit findings tracked through verified closure?'),
  (21,'LCP-P021','P021','Legal & Compliance','business-process','Policy and Procedure Management','tsg-legal-bp-area-11',NULL,'Are policies approved, versioned and available to affected staff?'),
  (22,'LCP-P022','P022','Legal & Compliance','business-process','Policy and Procedure Management','tsg-legal-bp-area-11',NULL,'Are acknowledgments and periodic policy reviews tracked?'),
  (23,'LCP-P023','P023','Legal & Compliance','business-process','Ethics and Code of Conduct','tsg-legal-bp-area-12',NULL,'Are conflicts of interest and ethics declarations collected?'),
  (24,'LCP-P024','P024','Legal & Compliance','business-process','Ethics and Code of Conduct','tsg-legal-bp-area-12',NULL,'Are misconduct concerns investigated through confidential channels?'),
  (25,'LCP-P025','P025','Legal & Compliance','business-process','Anti-Bribery and Anti-Corruption','tsg-legal-bp-area-13',NULL,'Are gifts, hospitality and sensitive payments subject to controls?'),
  (26,'LCP-P026','P026','Legal & Compliance','business-process','Anti-Bribery and Anti-Corruption','tsg-legal-bp-area-13',NULL,'Are high-risk third parties screened and reviewed?'),
  (27,'LCP-P027','P027','Legal & Compliance','business-process','Third-Party Compliance','tsg-legal-bp-area-14',NULL,'Is third-party due diligence risk-based and documented?'),
  (28,'LCP-P028','P028','Legal & Compliance','business-process','Third-Party Compliance','tsg-legal-bp-area-14',NULL,'Are sanctions, ownership and certifications monitored over time?'),
  (29,'LCP-P029','P029','Legal & Compliance','business-process','Trade and Export Compliance','tsg-legal-bp-area-15',NULL,'Are restricted parties and embargoed destinations screened before transactions?'),
  (30,'LCP-P030','P030','Legal & Compliance','business-process','Trade and Export Compliance','tsg-legal-bp-area-15',NULL,'Are export licenses and customs documentation managed appropriately?'),
  (31,'LCP-P031','P031','Legal & Compliance','business-process','Data Privacy Compliance','tsg-legal-bp-area-16',NULL,'Are personal data processing purposes and legal bases documented?'),
  (32,'LCP-P032','P032','Legal & Compliance','business-process','Data Privacy Compliance','tsg-legal-bp-area-16',NULL,'Are privacy requests and incidents resolved within applicable deadlines?'),
  (33,'LCP-P033','P033','Legal & Compliance','business-process','Data Protection and Retention','tsg-legal-bp-area-17',NULL,'Are retention periods and legal holds implemented consistently?'),
  (34,'LCP-P034','P034','Legal & Compliance','business-process','Data Protection and Retention','tsg-legal-bp-area-17',NULL,'Is disposal or deletion controlled, documented and auditable?'),
  (35,'LCP-P035','P035','Legal & Compliance','business-process','Financial Regulatory Compliance','tsg-legal-bp-area-18',NULL,'Are financial compliance controls mapped to reporting risks?'),
  (36,'LCP-P036','P036','Legal & Compliance','business-process','Financial Regulatory Compliance','tsg-legal-bp-area-18',NULL,'Are exceptions and evidence retained for required attestations?'),
  (37,'LCP-P037','P037','Legal & Compliance','business-process','Tax Compliance','tsg-legal-bp-area-19',NULL,'Are tax registrations and determinations kept current by jurisdiction?'),
  (38,'LCP-P038','P038','Legal & Compliance','business-process','Tax Compliance','tsg-legal-bp-area-19',NULL,'Are statutory tax reports and electronic documents timely and reconciled?'),
  (39,'LCP-P039','P039','Legal & Compliance','business-process','Labor and Employment Compliance','tsg-legal-bp-area-20',NULL,'Are employee time, pay and employment obligations monitored?'),
  (40,'LCP-P040','P040','Legal & Compliance','business-process','Labor and Employment Compliance','tsg-legal-bp-area-20',NULL,'Are HR compliance records retained and access restricted?'),
  (41,'LCP-P041','P041','Legal & Compliance','business-process','Health Safety and Environmental Compliance','tsg-legal-bp-area-21',NULL,'Are safety incidents and environmental obligations tracked?'),
  (42,'LCP-P042','P042','Legal & Compliance','business-process','Health Safety and Environmental Compliance','tsg-legal-bp-area-21',NULL,'Are corrective actions, permits and regulatory reports controlled?'),
  (43,'LCP-P043','P043','Legal & Compliance','business-process','Product Compliance','tsg-legal-bp-area-22',NULL,'Are product regulatory requirements validated before release?'),
  (44,'LCP-P044','P044','Legal & Compliance','business-process','Product Compliance','tsg-legal-bp-area-22',NULL,'Are product certifications and restricted-substance records current?'),
  (45,'LCP-P045','P045','Legal & Compliance','business-process','Intellectual Property Management','tsg-legal-bp-area-23',NULL,'Are IP assets, licenses and renewals cataloged?'),
  (46,'LCP-P046','P046','Legal & Compliance','business-process','Intellectual Property Management','tsg-legal-bp-area-23',NULL,'Are use rights and contractual restrictions monitored?'),
  (47,'LCP-P047','P047','Legal & Compliance','business-process','Records and Document Management','tsg-legal-bp-area-24',NULL,'Are records classified with ownership and retention rules?'),
  (48,'LCP-P048','P048','Legal & Compliance','business-process','Records and Document Management','tsg-legal-bp-area-24',NULL,'Can authorized staff retrieve complete, authentic evidence promptly?'),
  (49,'LCP-P049','P049','Legal & Compliance','business-process','Regulatory Reporting and Disclosure','tsg-legal-bp-area-25',NULL,'Are required disclosures assigned owners and due dates?'),
  (50,'LCP-P050','P050','Legal & Compliance','business-process','Regulatory Reporting and Disclosure','tsg-legal-bp-area-25',NULL,'Are submissions validated, approved and evidenced?'),
  (51,'LCP-P051','P051','Legal & Compliance','business-process','Compliance Incident Management','tsg-legal-bp-area-26',NULL,'Are incidents categorized, escalated and investigated consistently?'),
  (52,'LCP-P052','P052','Legal & Compliance','business-process','Compliance Incident Management','tsg-legal-bp-area-26',NULL,'Are root causes and corrective actions tracked to closure?'),
  (53,'LCP-P053','P053','Legal & Compliance','business-process','Business Continuity and Regulatory Resilience','tsg-legal-bp-area-27',NULL,'Are compliance-critical services included in continuity plans?'),
  (54,'LCP-P054','P054','Legal & Compliance','business-process','Business Continuity and Regulatory Resilience','tsg-legal-bp-area-27',NULL,'Are recovery capabilities tested and exceptions addressed?'),
  (55,'LCP-P055','P055','Legal & Compliance','business-process','Compliance Training and Awareness','tsg-legal-bp-area-28',NULL,'Is role-based mandatory compliance training assigned and tracked?'),
  (56,'LCP-P056','P056','Legal & Compliance','business-process','Compliance Training and Awareness','tsg-legal-bp-area-28',NULL,'Are overdue certifications escalated to accountable leaders?'),
  (57,'LCP-P057','P057','Legal & Compliance','business-process','Compliance Monitoring and Analytics','tsg-legal-bp-area-29',NULL,'Are KPIs and KRIs monitored with defined thresholds?'),
  (58,'LCP-P058','P058','Legal & Compliance','business-process','Compliance Monitoring and Analytics','tsg-legal-bp-area-29',NULL,'Are exceptions automatically flagged and reviewed?'),
  (59,'LCP-P059','P059','Legal & Compliance','business-process','Compliance Remediation and Improvement','tsg-legal-bp-area-30',NULL,'Are remediation actions prioritized by risk and assigned owners?'),
  (60,'LCP-P060','P060','Legal & Compliance','business-process','Compliance Remediation and Improvement','tsg-legal-bp-area-30',NULL,'Are closure evidence and sustained effectiveness independently verified?'),
  (61,'LCM-M001','M001','Data','master-data','Legal Entity','tsg-legal-md-area','tsg-legal-md-object-01','Is legal entity information complete, accurate and current for registration, ownership and jurisdiction attributes?'),
  (62,'LCM-M002','M002','Data','master-data','Legal Entity','tsg-legal-md-area','tsg-legal-md-object-01','Are ownership, authorization, change history and quality controls established for legal entity?'),
  (63,'LCM-M003','M003','Data','master-data','Regulatory Requirement','tsg-legal-md-area','tsg-legal-md-object-02','Is regulatory requirement information complete, accurate and current for applicable rules, source, effective date and jurisdiction?'),
  (64,'LCM-M004','M004','Data','master-data','Regulatory Requirement','tsg-legal-md-area','tsg-legal-md-object-02','Are ownership, authorization, change history and quality controls established for regulatory requirement?'),
  (65,'LCM-M005','M005','Data','master-data','Compliance Obligation','tsg-legal-md-area','tsg-legal-md-object-03','Is compliance obligation information complete, accurate and current for owner, due date, evidence and completion status?'),
  (66,'LCM-M006','M006','Data','master-data','Compliance Obligation','tsg-legal-md-area','tsg-legal-md-object-03','Are ownership, authorization, change history and quality controls established for compliance obligation?'),
  (67,'LCM-M007','M007','Data','master-data','Legal Contract','tsg-legal-md-area','tsg-legal-md-object-04','Is legal contract information complete, accurate and current for counterparties, terms, approvals and lifecycle dates?'),
  (68,'LCM-M008','M008','Data','master-data','Legal Contract','tsg-legal-md-area','tsg-legal-md-object-04','Are ownership, authorization, change history and quality controls established for legal contract?'),
  (69,'LCM-M009','M009','Data','master-data','Business Partner','tsg-legal-md-area','tsg-legal-md-object-05','Is business partner information complete, accurate and current for third-party identity, screening and due diligence?'),
  (70,'LCM-M010','M010','Data','master-data','Business Partner','tsg-legal-md-area','tsg-legal-md-object-05','Are ownership, authorization, change history and quality controls established for business partner?'),
  (71,'LCM-M011','M011','Data','master-data','Risk Register','tsg-legal-md-area','tsg-legal-md-object-06','Is risk register information complete, accurate and current for risk statement, owner, likelihood, impact and response?'),
  (72,'LCM-M012','M012','Data','master-data','Risk Register','tsg-legal-md-area','tsg-legal-md-object-06','Are ownership, authorization, change history and quality controls established for risk register?'),
  (73,'LCM-M013','M013','Data','master-data','Control Library','tsg-legal-md-area','tsg-legal-md-object-07','Is control library information complete, accurate and current for control objective, owner, frequency and testing evidence?'),
  (74,'LCM-M014','M014','Data','master-data','Control Library','tsg-legal-md-area','tsg-legal-md-object-07','Are ownership, authorization, change history and quality controls established for control library?'),
  (75,'LCM-M015','M015','Data','master-data','SoD Ruleset','tsg-legal-md-area','tsg-legal-md-object-08','Is sod ruleset information complete, accurate and current for conflicting privileges, severity and mitigations?'),
  (76,'LCM-M016','M016','Data','master-data','SoD Ruleset','tsg-legal-md-area','tsg-legal-md-object-08','Are ownership, authorization, change history and quality controls established for sod ruleset?'),
  (77,'LCM-M017','M017','Data','master-data','User and Role Authorization','tsg-legal-md-area','tsg-legal-md-object-09','Is user and role authorization information complete, accurate and current for roles, approvals, privilege history and certification?'),
  (78,'LCM-M018','M018','Data','master-data','User and Role Authorization','tsg-legal-md-area','tsg-legal-md-object-09','Are ownership, authorization, change history and quality controls established for user and role authorization?'),
  (79,'LCM-M019','M019','Data','master-data','Audit Plan and Findings','tsg-legal-md-area','tsg-legal-md-object-10','Is audit plan and findings information complete, accurate and current for scope, observations, owners and closure evidence?'),
  (80,'LCM-M020','M020','Data','master-data','Audit Plan and Findings','tsg-legal-md-area','tsg-legal-md-object-10','Are ownership, authorization, change history and quality controls established for audit plan and findings?'),
  (81,'LCM-M021','M021','Data','master-data','Policy Repository','tsg-legal-md-area','tsg-legal-md-object-11','Is policy repository information complete, accurate and current for version, approval, ownership and acknowledgment?'),
  (82,'LCM-M022','M022','Data','master-data','Policy Repository','tsg-legal-md-area','tsg-legal-md-object-11','Are ownership, authorization, change history and quality controls established for policy repository?'),
  (83,'LCM-M023','M023','Data','master-data','Compliance Incident','tsg-legal-md-area','tsg-legal-md-object-12','Is compliance incident information complete, accurate and current for category, severity, investigation and closure?'),
  (84,'LCM-M024','M024','Data','master-data','Compliance Incident','tsg-legal-md-area','tsg-legal-md-object-12','Are ownership, authorization, change history and quality controls established for compliance incident?'),
  (85,'LCM-M025','M025','Data','master-data','Regulatory License and Permit','tsg-legal-md-area','tsg-legal-md-object-13','Is regulatory license and permit information complete, accurate and current for license identifier, jurisdiction and expiration?'),
  (86,'LCM-M026','M026','Data','master-data','Regulatory License and Permit','tsg-legal-md-area','tsg-legal-md-object-13','Are ownership, authorization, change history and quality controls established for regulatory license and permit?'),
  (87,'LCM-M027','M027','Data','master-data','Sanctions and Restricted-Party Data','tsg-legal-md-area','tsg-legal-md-object-14','Is sanctions and restricted-party data information complete, accurate and current for source lists, matching outcomes and exceptions?'),
  (88,'LCM-M028','M028','Data','master-data','Sanctions and Restricted-Party Data','tsg-legal-md-area','tsg-legal-md-object-14','Are ownership, authorization, change history and quality controls established for sanctions and restricted-party data?'),
  (89,'LCM-M029','M029','Data','master-data','Data Privacy Classification','tsg-legal-md-area','tsg-legal-md-object-15','Is data privacy classification information complete, accurate and current for personal data types, purpose and legal basis?'),
  (90,'LCM-M030','M030','Data','master-data','Data Privacy Classification','tsg-legal-md-area','tsg-legal-md-object-15','Are ownership, authorization, change history and quality controls established for data privacy classification?'),
  (91,'LCM-M031','M031','Data','master-data','Data Retention Schedule','tsg-legal-md-area','tsg-legal-md-object-16','Is data retention schedule information complete, accurate and current for record category, retention period and disposal?'),
  (92,'LCM-M032','M032','Data','master-data','Data Retention Schedule','tsg-legal-md-area','tsg-legal-md-object-16','Are ownership, authorization, change history and quality controls established for data retention schedule?'),
  (93,'LCM-M033','M033','Data','master-data','Employee Compliance Record','tsg-legal-md-area','tsg-legal-md-object-17','Is employee compliance record information complete, accurate and current for training, declarations and policy acknowledgments?'),
  (94,'LCM-M034','M034','Data','master-data','Employee Compliance Record','tsg-legal-md-area','tsg-legal-md-object-17','Are ownership, authorization, change history and quality controls established for employee compliance record?'),
  (95,'LCM-M035','M035','Data','master-data','Product Compliance Record','tsg-legal-md-area','tsg-legal-md-object-18','Is product compliance record information complete, accurate and current for certification, restricted substances and approvals?'),
  (96,'LCM-M036','M036','Data','master-data','Product Compliance Record','tsg-legal-md-area','tsg-legal-md-object-18','Are ownership, authorization, change history and quality controls established for product compliance record?'),
  (97,'LCM-M037','M037','Data','master-data','Environmental Compliance Record','tsg-legal-md-area','tsg-legal-md-object-19','Is environmental compliance record information complete, accurate and current for permits, incidents and statutory reporting?'),
  (98,'LCM-M038','M038','Data','master-data','Environmental Compliance Record','tsg-legal-md-area','tsg-legal-md-object-19','Are ownership, authorization, change history and quality controls established for environmental compliance record?'),
  (99,'LCM-M039','M039','Data','master-data','Legal Case and Matter','tsg-legal-md-area','tsg-legal-md-object-20','Is legal case and matter information complete, accurate and current for case status, counsel, costs and legal hold?'),
  (100,'LCM-M040','M040','Data','master-data','Legal Case and Matter','tsg-legal-md-area','tsg-legal-md-object-20','Are ownership, authorization, change history and quality controls established for legal case and matter?'),
  (101,'LCM-M041','M041','Data','master-data','Corrective Action Record','tsg-legal-md-area','tsg-legal-md-object-21','Is corrective action record information complete, accurate and current for owner, due date, progress and verification?'),
  (102,'LCM-M042','M042','Data','master-data','Corrective Action Record','tsg-legal-md-area','tsg-legal-md-object-21','Are ownership, authorization, change history and quality controls established for corrective action record?'),
  (103,'LCM-M043','M043','Data','master-data','Compliance Evidence Repository','tsg-legal-md-area','tsg-legal-md-object-22','Is compliance evidence repository information complete, accurate and current for completeness, access, immutability and retrieval?'),
  (104,'LCM-M044','M044','Data','master-data','Compliance Evidence Repository','tsg-legal-md-area','tsg-legal-md-object-22','Are ownership, authorization, change history and quality controls established for compliance evidence repository?'),
  (105,'LCM-M045','M045','Data','master-data','Tax Registration and Classification','tsg-legal-md-area','tsg-legal-md-object-23','Is tax registration and classification information complete, accurate and current for tax ids, classification and jurisdiction?'),
  (106,'LCM-M046','M046','Data','master-data','Tax Registration and Classification','tsg-legal-md-area','tsg-legal-md-object-23','Are ownership, authorization, change history and quality controls established for tax registration and classification?'),
  (107,'LCM-M047','M047','Data','master-data','Compliance KPI and KRI Definition','tsg-legal-md-area','tsg-legal-md-object-24','Is compliance kpi and kri definition information complete, accurate and current for definition, formula, owner, target and threshold?'),
  (108,'LCM-M048','M048','Data','master-data','Compliance KPI and KRI Definition','tsg-legal-md-area','tsg-legal-md-object-24','Are ownership, authorization, change history and quality controls established for compliance kpi and kri definition?');

DO $validate_source$
BEGIN
 IF (SELECT count(*) FROM pg_temp.tsg_legal_sheet1)<>108
   OR (SELECT count(*) FROM pg_temp.tsg_legal_sheet1 WHERE element_id='business-process')<>60
   OR (SELECT count(*) FROM pg_temp.tsg_legal_sheet1 WHERE element_id='master-data')<>48
   OR (SELECT count(DISTINCT category_id) FROM pg_temp.tsg_legal_sheet1 WHERE element_id='business-process')<>30
   OR (SELECT count(DISTINCT object_id) FROM pg_temp.tsg_legal_sheet1 WHERE element_id='master-data')<>24
   OR EXISTS(SELECT 1 FROM pg_temp.tsg_legal_sheet1
      WHERE length(btrim(question_text))<15 OR right(btrim(question_text),1)<>'?'
         OR length(group_name)>120 OR length(question_text)>4000
         OR (element_id='business-process' AND (source_id !~ '^P[0-9]{3}$'
            OR question_id<>'LCP-'||source_id OR source_domain<>'Legal & Compliance' OR object_id IS NOT NULL))
         OR (element_id='master-data' AND (source_id !~ '^M[0-9]{3}$'
            OR question_id<>'LCM-'||source_id OR source_domain<>'Data' OR object_id IS NULL))) THEN
   RAISE EXCEPTION 'Legal Sheet1 import data is incomplete or invalid; no questions archived';
 END IF;
 -- ID collisions must never silently alter a custom question or another import.
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_legal_sheet1 t
   JOIN public.question_bank b ON b.id=t.question_id
   WHERE b.content->>'importBatch' IS DISTINCT FROM 'tsg-legal-compliance-sheet1-20261025'
      OR b.content->>'sourceRecordId' IS DISTINCT FROM t.source_id
      OR b.content->>'domain' IS DISTINCT FROM 'legal'
      OR b.content->>'domainElementId' IS DISTINCT FROM t.element_id) THEN
   RAISE EXCEPTION 'Legal Sheet1 question ID collision; import aborted without archiving';
 END IF;
 -- A remaining active question in any domain must not depend on a retired legal question.
 IF EXISTS (
   SELECT 1 FROM public.question_bank dependent
   CROSS JOIN LATERAL jsonb_array_elements(
     CASE WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
       THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END
   ) AS rule(value)
   JOIN public.question_bank source ON source.id=rule.value->>'questionId'
   WHERE dependent.active AND source.active
     AND source.content->>'domain'='legal'
     AND source.content->>'importBatch' IS DISTINCT FROM 'tsg-legal-compliance-sheet1-20261025'
     AND NOT (dependent.content->>'domain'='legal'
       AND dependent.content->>'importBatch' IS DISTINCT FROM 'tsg-legal-compliance-sheet1-20261025')
 ) THEN
   RAISE EXCEPTION 'An active question depends on an old Legal question; resolve its conditional rule before archiving';
 END IF;
END;
$validate_source$;

-- Thirty source-named Business Process groups, plus a single Master Data grouping
-- (Sheet1 provides only object names, not Master Data subcategories).
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT DISTINCT category_id,'management',NULL,group_name,
 'Legal Business Process grouping from Sheet1',''
FROM pg_temp.tsg_legal_sheet1 WHERE element_id='business-process'
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
VALUES('tsg-legal-md-area','management',NULL,'Legal & Compliance Master Data',
  'Legal and compliance data objects from Sheet1','')
ON CONFLICT(id) DO NOTHING;
DO $verify_catalog$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_legal_sheet1 t
   LEFT JOIN public.process_catalog p ON p.id=t.category_id
   WHERE p.id IS NULL OR p.type_id IS DISTINCT FROM 'management' OR p.parent_id IS NOT NULL
     OR p.name IS DISTINCT FROM CASE WHEN t.element_id='master-data'
         THEN 'Legal & Compliance Master Data' ELSE t.group_name END) THEN
   RAISE EXCEPTION 'Legal process catalog IDs conflict with existing labels or types';
 END IF;
END;
$verify_catalog$;

INSERT INTO public.master_data_objects(id,domain_id,category_id,name,description)
SELECT DISTINCT object_id,'legal','tsg-legal-md-area',group_name,
  'Master Data object from Legal & Compliance Sheet1'
FROM pg_temp.tsg_legal_sheet1 WHERE element_id='master-data'
ON CONFLICT(id) DO NOTHING;
DO $verify_objects$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_legal_sheet1 t
   LEFT JOIN public.master_data_objects obj ON obj.id=t.object_id
   WHERE t.element_id='master-data' AND
      (obj.id IS NULL OR obj.domain_id IS DISTINCT FROM 'legal'
       OR obj.category_id IS DISTINCT FROM t.category_id
       OR obj.name IS DISTINCT FROM t.group_name)) THEN
   RAISE EXCEPTION 'Legal Master Data objects conflict with an existing category or name';
 END IF;
END;
$verify_objects$;

-- Append only missing rows, retaining consultant edits/status on existing same-batch rows.
WITH start_position AS (SELECT coalesce(max(position),-1)+1 AS first FROM public.question_bank),
 missing AS (SELECT t.*,row_number() OVER(ORDER BY ordinal) AS seq
   FROM pg_temp.tsg_legal_sheet1 t
   WHERE NOT EXISTS(SELECT 1 FROM public.question_bank b WHERE b.id=t.question_id))
INSERT INTO public.question_bank(id,content,position,active)
SELECT t.question_id,jsonb_build_object(
  'id',t.question_id,'domain','legal','subcategory',t.group_name,
  'question',t.question_text,'responseType','maturity','weight',1,
  'quickAssessment',(t.source_id=ANY(ARRAY['P001','P003','P005','P007','P009'])),
  'detailedAssessment',true,'required',true,'allowComments',true,
  'notApplicableAllowed',true,'scoringRule','standard',
  'processTypeId','management','processCategoryId',t.category_id,
  'processCategoryName',CASE WHEN t.element_id='master-data'
     THEN 'Legal & Compliance Master Data' ELSE t.group_name END,
  'domainElementId',t.element_id,'domainElementName',
     CASE WHEN t.element_id='master-data' THEN 'Master Data' ELSE 'Business Process' END,
  'classificationNeedsReview',true,
  'importBatch','tsg-legal-compliance-sheet1-20261025',
  'sourceWorkbook','TSG Legal Compliance Assessment Workbook.xlsx',
  'sourceSheet','Sheet1','sourceRecordId',t.source_id,
  'sourceDomainLabel',t.source_domain,'sourceQuestionOrigin','verbatim from Sheet1'
 ) || CASE WHEN t.element_id='master-data'
    THEN jsonb_build_object('dataObjectId',t.object_id,'dataObjectName',t.group_name)
    ELSE '{}'::jsonb END,
 p.first+t.seq-1,true
FROM missing t CROSS JOIN start_position p
ON CONFLICT(id) DO NOTHING;

DO $verify_import$
BEGIN
 IF (SELECT count(*) FROM public.question_bank b
   JOIN pg_temp.tsg_legal_sheet1 t ON t.question_id=b.id
   WHERE b.content->>'importBatch'='tsg-legal-compliance-sheet1-20261025'
     AND b.content->>'sourceRecordId'=t.source_id
     AND b.content->>'domain'='legal'
     AND b.content->>'domainElementId'=t.element_id)<>108 THEN
   RAISE EXCEPTION 'Legal Sheet1 import did not yield all 108 questions; nothing archived';
 END IF;
END;
$verify_import$;

-- Archive ALL other active Legal questions, including original/custom questions,
-- only after the new import and its relationships are verified. No deletes.
UPDATE public.question_bank
SET active=false,updated_at=now()
WHERE active AND content->>'domain'='legal'
  AND content->>'importBatch' IS DISTINCT FROM 'tsg-legal-compliance-sheet1-20261025';
COMMIT;
