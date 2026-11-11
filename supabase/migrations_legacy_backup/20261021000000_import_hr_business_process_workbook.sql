-- TSG HR Business Process Assessment workbook import.
-- Source: TSG_HR_Business_Process_Assessment.xlsx, worksheet "HR Assessment", rows 5–94.
-- Depends on 20261020000000_question_classification_elements.sql and earlier guided assessment migrations.
-- Atomic: an error rolls back the import; no client assessments/reports are updated or deleted.
-- Exactly 90 new detailed HR questions, 18 quick HR questions (one per HR Function).
-- Existing ACTIVE HR questions are RETIRED (active=false), not removed. Other domains are untouched.
-- Existing saved assessment snapshots (including drafts) are never rewritten.

BEGIN;

CREATE TEMP TABLE tsg_hr_workbook_rows (
 ordinal integer PRIMARY KEY CHECK (ordinal BETWEEN 1 AND 90),
 question_id text NOT NULL UNIQUE,
 hr_function text NOT NULL,
 question_text text NOT NULL,
 popit text NOT NULL CHECK (popit IN ('People','Organization','Process','Information','Technology')),
 target_rating smallint NOT NULL CHECK (target_rating BETWEEN 1 AND 5),
 quick_assessment boolean NOT NULL
) ON COMMIT DROP;

INSERT INTO tsg_hr_workbook_rows
 (ordinal,question_id,hr_function,question_text,popit,target_rating,quick_assessment)
VALUES
  (1,'HR-01-01','Workforce Planning','Is the annual workforce plan linked to strategy and budget?','People',4,true),
  (2,'HR-01-02','Workforce Planning','Are staffing needs forecast by role and skill?','Organization',4,false),
  (3,'HR-01-03','Workforce Planning','Are capacity and utilization measured?','Process',4,false),
  (4,'HR-01-04','Workforce Planning','Are critical workforce shortages identified?','Information',4,false),
  (5,'HR-01-05','Workforce Planning','Are staffing forecasts reconciled with finance?','Technology',4,false),
  (6,'HR-02-01','Recruitment','Is the requisition-to-offer process documented?','People',4,false),
  (7,'HR-02-02','Recruitment','Are role qualifications and salary ranges standardized?','Organization',4,true),
  (8,'HR-02-03','Recruitment','Are selection criteria and approvals consistent?','Process',4,false),
  (9,'HR-02-04','Recruitment','Are background and eligibility checks controlled?','Information',4,false),
  (10,'HR-02-05','Recruitment','Are recruitment source, speed and cost tracked?','Technology',4,false),
  (11,'HR-03-01','Onboarding','Are position-specific onboarding checklists used?','People',4,false),
  (12,'HR-03-02','Onboarding','Are required employment documents completed timely?','Organization',4,false),
  (13,'HR-03-03','Onboarding','Are systems and equipment ready on day one?','Process',4,true),
  (14,'HR-03-04','Onboarding','Are 30/60/90-day expectations defined?','Information',4,false),
  (15,'HR-03-05','Onboarding','Is onboarding effectiveness evaluated?','Technology',4,false),
  (16,'HR-04-01','Learning & Development','Are competency requirements defined by role?','People',4,false),
  (17,'HR-04-02','Learning & Development','Are skills gaps periodically assessed?','Organization',4,false),
  (18,'HR-04-03','Learning & Development','Is mandatory training completion tracked?','Process',4,false),
  (19,'HR-04-04','Learning & Development','Are training outcomes and costs evaluated?','Information',4,true),
  (20,'HR-04-05','Learning & Development','Are individual career plans established?','Technology',4,false),
  (21,'HR-05-01','Compensation','Are salary grades and bands documented?','People',4,false),
  (22,'HR-05-02','Compensation','Are pay changes subject to formal approval?','Organization',4,false),
  (23,'HR-05-03','Compensation','Are incentives tied to measurable performance?','Process',4,false),
  (24,'HR-05-04','Compensation','Are pay equity and market competitiveness reviewed?','Information',4,false),
  (25,'HR-05-05','Compensation','Are compensation changes reconciled with payroll?','Technology',4,true),
  (26,'HR-06-01','Benefits','Are benefits eligibility rules consistently applied?','People',4,true),
  (27,'HR-06-02','Benefits','Are enrollments and changes timely and accurate?','Organization',4,false),
  (28,'HR-06-03','Benefits','Are provider invoices reconciled to payroll deductions?','Process',4,false),
  (29,'HR-06-04','Benefits','Are employee inquiries tracked to resolution?','Information',4,false),
  (30,'HR-06-05','Benefits','Are benefit costs and participation analyzed?','Technology',4,false),
  (31,'HR-07-01','Time & Attendance','Are hours captured and approved consistently?','People',4,false),
  (32,'HR-07-02','Time & Attendance','Is overtime authorized and monitored?','Organization',4,true),
  (33,'HR-07-03','Time & Attendance','Are PTO balances maintained accurately?','Process',4,false),
  (34,'HR-07-04','Time & Attendance','Are applicable protected leave rules implemented?','Information',4,false),
  (35,'HR-07-05','Time & Attendance','Does timekeeping reconcile to payroll?','Technology',4,false),
  (36,'HR-08-01','Payroll','Are payroll inputs independently approved?','People',4,false),
  (37,'HR-08-02','Payroll','Are wages, deductions and withholding validated?','Organization',4,false),
  (38,'HR-08-03','Payroll','Are payroll duties segregated appropriately?','Process',4,true),
  (39,'HR-08-04','Payroll','Are payroll registers reconciled to the general ledger?','Information',4,false),
  (40,'HR-08-05','Payroll','Are payroll errors logged and corrected promptly?','Technology',4,false),
  (41,'HR-09-01','Performance','Are performance goals documented by role?','People',4,false),
  (42,'HR-09-02','Performance','Are goals linked to organizational objectives?','Organization',4,false),
  (43,'HR-09-03','Performance','Are reviews conducted on schedule?','Process',4,false),
  (44,'HR-09-04','Performance','Are corrective action plans used consistently?','Information',4,true),
  (45,'HR-09-05','Performance','Are results linked to development and rewards?','Technology',4,false),
  (46,'HR-10-01','Employee Relations','Are grievances handled through defined procedures?','People',4,false),
  (47,'HR-10-02','Employee Relations','Is employee engagement measured?','Organization',4,false),
  (48,'HR-10-03','Employee Relations','Are disciplinary actions documented consistently?','Process',4,false),
  (49,'HR-10-04','Employee Relations','Are employee concerns investigated promptly?','Information',4,false),
  (50,'HR-10-05','Employee Relations','Are retention risks identified and addressed?','Technology',4,true),
  (51,'HR-11-01','Organizational Design','Is the organizational chart current?','People',4,true),
  (52,'HR-11-02','Organizational Design','Are job descriptions aligned to actual work?','Organization',4,false),
  (53,'HR-11-03','Organizational Design','Are decision rights and approval limits documented?','Process',4,false),
  (54,'HR-11-04','Organizational Design','Are overlaps and accountability gaps addressed?','Information',4,false),
  (55,'HR-11-05','Organizational Design','Is organizational structure reviewed for growth?','Technology',4,false),
  (56,'HR-12-01','Compliance','Are HR policies reviewed for applicable laws?','People',4,false),
  (57,'HR-12-02','Compliance','Are classifications, wages and records audited?','Organization',4,true),
  (58,'HR-12-03','Compliance','Are safety incidents tracked and addressed?','Process',4,false),
  (59,'HR-12-04','Compliance','Are harassment and retaliation controls documented?','Information',4,false),
  (60,'HR-12-05','Compliance','Are compliance findings tracked to closure?','Technology',4,false),
  (61,'HR-13-01','Succession','Are mission-critical roles identified?','People',4,false),
  (62,'HR-13-02','Succession','Are succession and contingency plans established?','Organization',4,false),
  (63,'HR-13-03','Succession','Are leadership competencies defined?','Process',4,true),
  (64,'HR-13-04','Succession','Are future leaders developed through objective criteria?','Information',4,false),
  (65,'HR-13-05','Succession','Are succession plans reviewed regularly?','Technology',4,false),
  (66,'HR-14-01','Retirement','Are plan eligibility and vesting administered accurately?','People',4,false),
  (67,'HR-14-02','Retirement','Are contributions reconciled to plan records?','Organization',4,false),
  (68,'HR-14-03','Retirement','Are required disclosures delivered timely?','Process',4,false),
  (69,'HR-14-04','Retirement','Are retirement-related workforce impacts forecast?','Information',4,true),
  (70,'HR-14-05','Retirement','Are knowledge-transfer plans used for retirements?','Technology',4,false),
  (71,'HR-15-01','Offboarding','Are separations managed through documented workflows?','People',4,false),
  (72,'HR-15-02','Offboarding','Are final pay and benefits handled compliantly?','Organization',4,false),
  (73,'HR-15-03','Offboarding','Are assets returned and system access revoked?','Process',4,false),
  (74,'HR-15-04','Offboarding','Are exit interviews and trends analyzed?','Information',4,false),
  (75,'HR-15-05','Offboarding','Are separation records retained appropriately?','Technology',4,true),
  (76,'HR-16-01','HR Data','Are HR data definitions and standards documented?','People',4,true),
  (77,'HR-16-02','HR Data','Are employee records complete and accurate?','Organization',4,false),
  (78,'HR-16-03','HR Data','Are data owners and stewards designated?','Process',4,false),
  (79,'HR-16-04','HR Data','Are privacy, access and retention controls implemented?','Information',4,false),
  (80,'HR-16-05','HR Data','Are HR dashboards and analytics used for decisions?','Technology',4,false),
  (81,'HR-17-01','Systems of Record','Are authoritative sources designated for HR data?','People',4,false),
  (82,'HR-17-02','Systems of Record','Are employee identifiers consistent across systems?','Organization',4,true),
  (83,'HR-17-03','Systems of Record','Are integrations monitored and reconciled?','Process',4,false),
  (84,'HR-17-04','Systems of Record','Are employee changes synchronized across systems?','Information',4,false),
  (85,'HR-17-05','Systems of Record','Are access, backup and recovery controls tested?','Technology',4,false),
  (86,'HR-18-01','HR Governance','Is HR strategy aligned to business priorities?','People',4,false),
  (87,'HR-18-02','HR Governance','Are HR process owners and decision rights assigned?','Organization',4,false),
  (88,'HR-18-03','HR Governance','Are HR service levels defined and monitored?','Process',4,true),
  (89,'HR-18-04','HR Governance','Are policies version-controlled and communicated?','Information',4,false),
  (90,'HR-18-05','HR Governance','Are continuous improvement reviews scheduled?','Technology',4,false);

-- Preflight checks before any persistent changes.
DO $check$
DECLARE
  actual_count integer;
BEGIN
 SELECT count(*) INTO actual_count FROM pg_temp.tsg_hr_workbook_rows;
 IF actual_count<>90 THEN RAISE EXCEPTION 'Workbook must contain 90 HR questions, got %',actual_count; END IF;
 IF (SELECT count(DISTINCT hr_function) FROM pg_temp.tsg_hr_workbook_rows)<>18 THEN
   RAISE EXCEPTION 'Workbook must contain exactly 18 HR Functions';
 END IF;
 IF EXISTS (SELECT 1 FROM (SELECT hr_function,count(*) n,count(DISTINCT popit) p
   FROM pg_temp.tsg_hr_workbook_rows GROUP BY hr_function) x WHERE x.n<>5 OR x.p<>5) THEN
   RAISE EXCEPTION 'Each HR Function must contain one question per POPIT dimension';
 END IF;
 IF (SELECT count(*) FROM pg_temp.tsg_hr_workbook_rows WHERE quick_assessment)<>18 THEN
   RAISE EXCEPTION 'Expected 18 quick HR questions';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id='hr' AND active) THEN
   RAISE EXCEPTION 'The People & Organization (hr) assessment domain must be active';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.question_classification_options
    WHERE kind='domain_element' AND id='business-process') THEN
   RAISE EXCEPTION 'Run the Domain / Transformation classification migration first';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_hr_workbook_rows r WHERE NOT EXISTS (
   SELECT 1 FROM public.question_classification_options o
   WHERE o.kind='change_element' AND o.id=lower(r.popit))) THEN
   RAISE EXCEPTION 'POPIT options are missing from question_classification_options';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_hr_workbook_rows r JOIN public.question_bank b
   ON b.id=r.question_id
   WHERE coalesce(b.content->>'importBatch','')<>'tsg-hr-business-process-20261020') THEN
   RAISE EXCEPTION 'Question ID collision: existing non-imported question uses an HR worksheet ID';
 END IF;
END;
$check$;

-- Process Type is not in the workbook. Consultant assumption:
-- Management = workforce planning, performance, org design, compliance, succession, HR governance;
-- Support = the other 12 HR functions. Domain Element is Business Process for ALL 90.
-- Category descriptions/examples below are consultant-authored context, not workbook columns.
INSERT INTO public.process_catalog (id,type_id,parent_id,name,description,example)
VALUES
  ('tsg-hr-workforce-planning','management',NULL,'Workforce Planning','Establishing workforce demand, skills, and capacity plans aligned with business direction.','Review forecast staffing needs against an annual operating plan.'),
  ('tsg-hr-recruitment','support',NULL,'Recruitment','Managing approved requisitions, candidate evaluation, hiring decisions and recruitment metrics.','Use approved job requirements, consistent interviews and documented offers.'),
  ('tsg-hr-onboarding','support',NULL,'Onboarding','Preparing new employees for their roles, responsibilities and required systems.','Complete onboarding tasks and review progress at 30, 60 and 90 days.'),
  ('tsg-hr-learning-development','support',NULL,'Learning & Development','Assessing capability gaps, delivering training and evaluating employee development.','Track mandatory training and check whether training closes identified skill gaps.'),
  ('tsg-hr-compensation','support',NULL,'Compensation','Managing pay structures, approvals, incentives and pay equity reviews.','Apply approved salary bands and reconcile authorized pay changes.'),
  ('tsg-hr-benefits','support',NULL,'Benefits','Administering employee benefits eligibility, enrollment, provider reconciliation and service.','Reconcile benefits changes with payroll deductions.'),
  ('tsg-hr-time-attendance','support',NULL,'Time & Attendance','Recording hours, time-off and leave while maintaining accurate payroll inputs.','Review time approvals and reconcile timekeeping with payroll.'),
  ('tsg-hr-payroll','support',NULL,'Payroll','Processing validated payroll inputs, deductions, reconciliation and corrections.','Approve payroll changes and reconcile payroll registers to accounting records.'),
  ('tsg-hr-performance','management',NULL,'Performance','Defining employee performance goals, conducting reviews and following up on results.','Document performance objectives and review them at an agreed cadence.'),
  ('tsg-hr-employee-relations','support',NULL,'Employee Relations','Handling employee concerns, engagement, grievances and retention risks.','Record investigations and close employee concerns through a defined process.'),
  ('tsg-hr-organizational-design','management',NULL,'Organizational Design','Structuring responsibilities, job roles, decision rights and accountability.','Maintain reporting lines and review role clarity during business growth.'),
  ('tsg-hr-compliance','management',NULL,'Compliance','Maintaining HR policies, testing employment controls and closing compliance findings.','Review HR policy changes and document corrective actions.'),
  ('tsg-hr-succession','management',NULL,'Succession','Identifying critical roles and developing contingency and succession plans.','Identify successors for key roles and review readiness annually.'),
  ('tsg-hr-retirement','support',NULL,'Retirement','Administering retirement plans and preparing workforce knowledge transfer.','Reconcile plan contributions and document knowledge transfer.'),
  ('tsg-hr-offboarding','support',NULL,'Offboarding','Managing departures, final pay, asset recovery and access deprovisioning.','Use an offboarding checklist to close final-pay and access tasks.'),
  ('tsg-hr-hr-data','support',NULL,'HR Data','Governing personnel data standards, accuracy, privacy and reporting.','Assign HR data owners and review data-quality exceptions.'),
  ('tsg-hr-systems-of-record','support',NULL,'Systems of Record','Managing authoritative HR systems and reliable employee-data integrations.','Reconcile HR system data and test account recovery processes.'),
  ('tsg-hr-hr-governance','management',NULL,'HR Governance','Aligning HR direction, process ownership, service levels and improvement reviews.','Assign process owners and track HR service performance against targets.')
ON CONFLICT (id) DO NOTHING;

-- Prevent reuse of a matching ID for a different process/category definition.
DO $validate_categories$
BEGIN
 IF EXISTS (
   SELECT 1 FROM (VALUES
     ('tsg-hr-workforce-planning','Workforce Planning','management'),
     ('tsg-hr-recruitment','Recruitment','support'),
     ('tsg-hr-onboarding','Onboarding','support'),
     ('tsg-hr-learning-development','Learning & Development','support'),
     ('tsg-hr-compensation','Compensation','support'),
     ('tsg-hr-benefits','Benefits','support'),
     ('tsg-hr-time-attendance','Time & Attendance','support'),
     ('tsg-hr-payroll','Payroll','support'),
     ('tsg-hr-performance','Performance','management'),
     ('tsg-hr-employee-relations','Employee Relations','support'),
     ('tsg-hr-organizational-design','Organizational Design','management'),
     ('tsg-hr-compliance','Compliance','management'),
     ('tsg-hr-succession','Succession','management'),
     ('tsg-hr-retirement','Retirement','support'),
     ('tsg-hr-offboarding','Offboarding','support'),
     ('tsg-hr-hr-data','HR Data','support'),
     ('tsg-hr-systems-of-record','Systems of Record','support'),
     ('tsg-hr-hr-governance','HR Governance','management')
   ) AS expected(id,name,type_id)
   LEFT JOIN public.process_catalog actual ON actual.id=expected.id
   WHERE actual.id IS NULL OR actual.parent_id IS NOT NULL
     OR actual.name IS DISTINCT FROM expected.name OR actual.type_id IS DISTINCT FROM expected.type_id
 ) THEN RAISE EXCEPTION 'HR Process Category ID collision; review process_catalog before importing'; END IF;
END;
$validate_categories$;

-- Publish the imported questions. No existing question content is overwritten on a rerun.
-- Position follows the current bank so the new HR functions are consecutive.
-- The workbook rating fields describe a TARGET 4/5, not actual assessment responses.
-- A 1–5 maturity answer is therefore collected from each future client.
WITH next_position AS (SELECT coalesce(max(position),-1)+1 AS starting FROM public.question_bank)
INSERT INTO public.question_bank(id,content,position,active)
SELECT r.question_id,
  jsonb_build_object(
    'id',r.question_id,
    'domain','hr',
    'subcategory',r.hr_function,
    'question',r.question_text,
    'responseType','maturity',
    'weight',1,
    'quickAssessment',r.quick_assessment,
    'detailedAssessment',true,
    'required',true,
    'allowComments',true,
    'notApplicableAllowed',true,
    'scoringRule','standard',
    'processTypeId', pc.type_id,
    'processCategoryId', pc.id,
    'domainElementId','business-process',
    'domainElementName','Business Process',
    'transformationElementId',lower(r.popit),
    'transformationElementName',r.popit,
    'classificationNeedsReview',false,
    'sourceTargetRating',r.target_rating,
    'sourceWorkbook','TSG_HR_Business_Process_Assessment.xlsx',
    'sourceWorksheet','HR Assessment',
    'importBatch','tsg-hr-business-process-20261020'
  ),
  np.starting + r.ordinal - 1,
  true
FROM pg_temp.tsg_hr_workbook_rows r
JOIN public.process_catalog pc ON pc.id=('tsg-hr-' || regexp_replace(lower(r.hr_function),'[^a-z0-9]+','-','g'))
CROSS JOIN next_position np
ON CONFLICT (id) DO NOTHING;

-- If first-time import has not inserted all 90 rows, stop with a rollback.
DO $confirm_import$
BEGIN
 IF (SELECT count(*) FROM public.question_bank b
       JOIN pg_temp.tsg_hr_workbook_rows r ON r.question_id=b.id
       WHERE b.content->>'importBatch'='tsg-hr-business-process-20261020')<>90 THEN
    RAISE EXCEPTION 'Not all 90 HR questions could be published';
 END IF;
END;
$confirm_import$;

-- Retire old ACTIVE HR questions, including any earlier custom HR questions, without deleting them.
-- Historical assessment data/answers, drafts, reports, and all NON-HR questions are untouched.
UPDATE public.question_bank b
SET active=false, updated_at=now()
WHERE b.active AND b.content->>'domain'='hr'
  AND NOT EXISTS(SELECT 1 FROM pg_temp.tsg_hr_workbook_rows r WHERE r.question_id=b.id);

-- A rerun leaves imported questions unchanged, including any later intentional retirements.

COMMIT;
