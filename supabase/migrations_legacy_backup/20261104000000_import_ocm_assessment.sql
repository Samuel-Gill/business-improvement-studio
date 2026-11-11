-- SAP Organizational Change Management (OCM) new assessment domain.
-- Source workbook: TSG_SAP_OCM_Assessment_Workbook.xlsx SHA256 36c527762f34dde45833cbc691b9761ef0b45d2831338b3ea6cf6a1de80bd46d
-- Only "OCM Process Assessment" (126 questions) and "OCM Data Assessment" (75 questions) are imported.
-- Preserves question wording/IDs and original source groupings. All other sheets are excluded.
-- Source criticality is 3 for each row and is mapped to question weight=3. Source
-- maturity cells are blank and become responseType=maturity, not pre-filled answers.
-- Management process type is provisional (not supplied as a type in the workbook).
-- Existing domains, questions, assessments, assignments and reports are never modified.
BEGIN;

DO $requirements$
BEGIN
 IF to_regclass('public.question_bank') IS NULL OR to_regclass('public.process_catalog') IS NULL
    OR to_regclass('public.master_data_objects') IS NULL
    OR to_regclass('public.question_classification_options') IS NULL
    OR to_regclass('public.assessment_domains') IS NULL THEN
   RAISE EXCEPTION 'Apply the guided assessment and classification migrations before the OCM import';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.process_types WHERE id='management')
    OR NOT EXISTS (SELECT 1 FROM public.question_classification_options
       WHERE kind='domain_element' AND id='business-process' AND label='Business Process')
    OR NOT EXISTS (SELECT 1 FROM public.question_classification_options
       WHERE kind='domain_element' AND id='master-data' AND label='Master Data') THEN
   RAISE EXCEPTION 'OCM requires the existing Management process type and both domain elements';
 END IF;
END;
$requirements$;

-- Serialize OCM import and avoid partial catalog changes on a source collision.
LOCK TABLE public.assessment_domains,public.question_bank,public.process_catalog,
  public.master_data_objects IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tsg_ocm_import (
 ordinal integer PRIMARY KEY CHECK (ordinal BETWEEN 1 AND 201),
 question_id text NOT NULL UNIQUE,
 element_id text NOT NULL CHECK (element_id IN ('business-process','master-data')),
 group_name text NOT NULL,
 detail_name text NOT NULL,
 question_text text NOT NULL,
 criticality integer NOT NULL CHECK (criticality BETWEEN 1 AND 5),
 category_id text NOT NULL,
 subprocess_id text,
 object_id text,
 source_sheet text NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.tsg_ocm_import VALUES
  (1,'OCM-P001','business-process','OCM Strategy and Planning','Change vision','To what extent is change vision formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-001',NULL,'OCM Process Assessment'),
  (2,'OCM-P002','business-process','OCM Strategy and Planning','Business case','To what extent is business case formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-002',NULL,'OCM Process Assessment'),
  (3,'OCM-P003','business-process','OCM Strategy and Planning','Transformation objectives','To what extent is transformation objectives formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-003',NULL,'OCM Process Assessment'),
  (4,'OCM-P004','business-process','OCM Strategy and Planning','OCM strategy','To what extent is ocm strategy formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-004',NULL,'OCM Process Assessment'),
  (5,'OCM-P005','business-process','OCM Strategy and Planning','OCM roadmap','To what extent is ocm roadmap formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-005',NULL,'OCM Process Assessment'),
  (6,'OCM-P006','business-process','OCM Strategy and Planning','Resource allocation','To what extent is resource allocation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-006',NULL,'OCM Process Assessment'),
  (7,'OCM-P007','business-process','OCM Strategy and Planning','Success measures','To what extent is success measures formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-01','tsg-ocm-bp-item-007',NULL,'OCM Process Assessment'),
  (8,'OCM-P008','business-process','Stakeholder Identification and Analysis','Stakeholder register','To what extent is stakeholder register formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-008',NULL,'OCM Process Assessment'),
  (9,'OCM-P009','business-process','Stakeholder Identification and Analysis','Influence matrix','To what extent is influence matrix formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-009',NULL,'OCM Process Assessment'),
  (10,'OCM-P010','business-process','Stakeholder Identification and Analysis','Stakeholder segmentation','To what extent is stakeholder segmentation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-010',NULL,'OCM Process Assessment'),
  (11,'OCM-P011','business-process','Stakeholder Identification and Analysis','Engagement plan','To what extent is engagement plan formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-011',NULL,'OCM Process Assessment'),
  (12,'OCM-P012','business-process','Stakeholder Identification and Analysis','Stakeholder sentiment','To what extent is stakeholder sentiment formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-012',NULL,'OCM Process Assessment'),
  (13,'OCM-P013','business-process','Stakeholder Identification and Analysis','Stakeholder ownership','To what extent is stakeholder ownership formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-013',NULL,'OCM Process Assessment'),
  (14,'OCM-P014','business-process','Stakeholder Identification and Analysis','Stakeholder mapping','To what extent is stakeholder mapping formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-02','tsg-ocm-bp-item-014',NULL,'OCM Process Assessment'),
  (15,'OCM-P015','business-process','Leadership Alignment and Sponsorship','Sponsor identification','To what extent is sponsor identification formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-015',NULL,'OCM Process Assessment'),
  (16,'OCM-P016','business-process','Leadership Alignment and Sponsorship','Sponsor effectiveness','To what extent is sponsor effectiveness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-016',NULL,'OCM Process Assessment'),
  (17,'OCM-P017','business-process','Leadership Alignment and Sponsorship','Executive alignment','To what extent is executive alignment formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-017',NULL,'OCM Process Assessment'),
  (18,'OCM-P018','business-process','Leadership Alignment and Sponsorship','Sponsor communication','To what extent is sponsor communication formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-018',NULL,'OCM Process Assessment'),
  (19,'OCM-P019','business-process','Leadership Alignment and Sponsorship','Leadership visibility','To what extent is leadership visibility formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-019',NULL,'OCM Process Assessment'),
  (20,'OCM-P020','business-process','Leadership Alignment and Sponsorship','Leadership accountability','To what extent is leadership accountability formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-020',NULL,'OCM Process Assessment'),
  (21,'OCM-P021','business-process','Leadership Alignment and Sponsorship','Sponsor coalition','To what extent is sponsor coalition formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-03','tsg-ocm-bp-item-021',NULL,'OCM Process Assessment'),
  (22,'OCM-P022','business-process','Change Impact Analysis','Process impacts','To what extent is process impacts formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-022',NULL,'OCM Process Assessment'),
  (23,'OCM-P023','business-process','Change Impact Analysis','Job impacts','To what extent is job impacts formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-023',NULL,'OCM Process Assessment'),
  (24,'OCM-P024','business-process','Change Impact Analysis','Technology impacts','To what extent is technology impacts formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-024',NULL,'OCM Process Assessment'),
  (25,'OCM-P025','business-process','Change Impact Analysis','Organizational impacts','To what extent is organizational impacts formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-025',NULL,'OCM Process Assessment'),
  (26,'OCM-P026','business-process','Change Impact Analysis','Policy impacts','To what extent is policy impacts formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-026',NULL,'OCM Process Assessment'),
  (27,'OCM-P027','business-process','Change Impact Analysis','Impact mitigation','To what extent is impact mitigation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-027',NULL,'OCM Process Assessment'),
  (28,'OCM-P028','business-process','Change Impact Analysis','Current-to-future gap','To what extent is current-to-future gap formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-04','tsg-ocm-bp-item-028',NULL,'OCM Process Assessment'),
  (29,'OCM-P029','business-process','Communication Strategy and Planning','Communication plan','To what extent is communication plan formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-029',NULL,'OCM Process Assessment'),
  (30,'OCM-P030','business-process','Communication Strategy and Planning','Audience matrix','To what extent is audience matrix formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-030',NULL,'OCM Process Assessment'),
  (31,'OCM-P031','business-process','Communication Strategy and Planning','Key messages','To what extent is key messages formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-031',NULL,'OCM Process Assessment'),
  (32,'OCM-P032','business-process','Communication Strategy and Planning','Communication channels','To what extent is communication channels formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-032',NULL,'OCM Process Assessment'),
  (33,'OCM-P033','business-process','Communication Strategy and Planning','Communication schedule','To what extent is communication schedule formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-033',NULL,'OCM Process Assessment'),
  (34,'OCM-P034','business-process','Communication Strategy and Planning','Feedback tracking','To what extent is feedback tracking formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-034',NULL,'OCM Process Assessment'),
  (35,'OCM-P035','business-process','Communication Strategy and Planning','Communication effectiveness','To what extent is communication effectiveness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-05','tsg-ocm-bp-item-035',NULL,'OCM Process Assessment'),
  (36,'OCM-P036','business-process','Organizational Readiness Assessment','Readiness criteria','To what extent is readiness criteria formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-036',NULL,'OCM Process Assessment'),
  (37,'OCM-P037','business-process','Organizational Readiness Assessment','Readiness baseline','To what extent is readiness baseline formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-037',NULL,'OCM Process Assessment'),
  (38,'OCM-P038','business-process','Organizational Readiness Assessment','Departmental readiness','To what extent is departmental readiness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-038',NULL,'OCM Process Assessment'),
  (39,'OCM-P039','business-process','Organizational Readiness Assessment','Readiness surveys','To what extent is readiness surveys formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-039',NULL,'OCM Process Assessment'),
  (40,'OCM-P040','business-process','Organizational Readiness Assessment','Readiness scoring','To what extent is readiness scoring formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-040',NULL,'OCM Process Assessment'),
  (41,'OCM-P041','business-process','Organizational Readiness Assessment','Readiness remediation','To what extent is readiness remediation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-041',NULL,'OCM Process Assessment'),
  (42,'OCM-P042','business-process','Organizational Readiness Assessment','Readiness sign-off','To what extent is readiness sign-off formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-06','tsg-ocm-bp-item-042',NULL,'OCM Process Assessment'),
  (43,'OCM-P043','business-process','Change Resistance Management','Resistance register','To what extent is resistance register formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-043',NULL,'OCM Process Assessment'),
  (44,'OCM-P044','business-process','Change Resistance Management','Resistance categorization','To what extent is resistance categorization formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-044',NULL,'OCM Process Assessment'),
  (45,'OCM-P045','business-process','Change Resistance Management','Root cause analysis','To what extent is root cause analysis formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-045',NULL,'OCM Process Assessment'),
  (46,'OCM-P046','business-process','Change Resistance Management','Resistance mitigation','To what extent is resistance mitigation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-046',NULL,'OCM Process Assessment'),
  (47,'OCM-P047','business-process','Change Resistance Management','Escalation process','To what extent is escalation process formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-047',NULL,'OCM Process Assessment'),
  (48,'OCM-P048','business-process','Change Resistance Management','Resistance resolution','To what extent is resistance resolution formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-048',NULL,'OCM Process Assessment'),
  (49,'OCM-P049','business-process','Change Resistance Management','Resistance trends','To what extent is resistance trends formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-07','tsg-ocm-bp-item-049',NULL,'OCM Process Assessment'),
  (50,'OCM-P050','business-process','Training Strategy and Learning Management','Training needs assessment','To what extent is training needs assessment formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-050',NULL,'OCM Process Assessment'),
  (51,'OCM-P051','business-process','Training Strategy and Learning Management','Role-based curriculum','To what extent is role-based curriculum formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-051',NULL,'OCM Process Assessment'),
  (52,'OCM-P052','business-process','Training Strategy and Learning Management','Training materials','To what extent is training materials formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-052',NULL,'OCM Process Assessment'),
  (53,'OCM-P053','business-process','Training Strategy and Learning Management','Learning management','To what extent is learning management formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-053',NULL,'OCM Process Assessment'),
  (54,'OCM-P054','business-process','Training Strategy and Learning Management','Training attendance','To what extent is training attendance formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-054',NULL,'OCM Process Assessment'),
  (55,'OCM-P055','business-process','Training Strategy and Learning Management','Competency validation','To what extent is competency validation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-055',NULL,'OCM Process Assessment'),
  (56,'OCM-P056','business-process','Training Strategy and Learning Management','Training effectiveness','To what extent is training effectiveness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-08','tsg-ocm-bp-item-056',NULL,'OCM Process Assessment'),
  (57,'OCM-P057','business-process','Business Process and Role Alignment','Process ownership','To what extent is process ownership formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-057',NULL,'OCM Process Assessment'),
  (58,'OCM-P058','business-process','Business Process and Role Alignment','Process standardization','To what extent is process standardization formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-058',NULL,'OCM Process Assessment'),
  (59,'OCM-P059','business-process','Business Process and Role Alignment','Role-to-process mapping','To what extent is role-to-process mapping formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-059',NULL,'OCM Process Assessment'),
  (60,'OCM-P060','business-process','Business Process and Role Alignment','RACI','To what extent is raci formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-060',NULL,'OCM Process Assessment'),
  (61,'OCM-P061','business-process','Business Process and Role Alignment','SOP updates','To what extent is sop updates formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-061',NULL,'OCM Process Assessment'),
  (62,'OCM-P062','business-process','Business Process and Role Alignment','Procedure validation','To what extent is procedure validation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-062',NULL,'OCM Process Assessment'),
  (63,'OCM-P063','business-process','Business Process and Role Alignment','Role transition','To what extent is role transition formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-09','tsg-ocm-bp-item-063',NULL,'OCM Process Assessment'),
  (64,'OCM-P064','business-process','Change Network and Champion Management','Champion selection','To what extent is champion selection formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-064',NULL,'OCM Process Assessment'),
  (65,'OCM-P065','business-process','Change Network and Champion Management','Champion network','To what extent is champion network formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-065',NULL,'OCM Process Assessment'),
  (66,'OCM-P066','business-process','Change Network and Champion Management','Champion responsibilities','To what extent is champion responsibilities formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-066',NULL,'OCM Process Assessment'),
  (67,'OCM-P067','business-process','Change Network and Champion Management','Champion training','To what extent is champion training formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-067',NULL,'OCM Process Assessment'),
  (68,'OCM-P068','business-process','Change Network and Champion Management','Champion engagement','To what extent is champion engagement formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-068',NULL,'OCM Process Assessment'),
  (69,'OCM-P069','business-process','Change Network and Champion Management','Champion performance','To what extent is champion performance formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-069',NULL,'OCM Process Assessment'),
  (70,'OCM-P070','business-process','Change Network and Champion Management','Super-user coverage','To what extent is super-user coverage formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-10','tsg-ocm-bp-item-070',NULL,'OCM Process Assessment'),
  (71,'OCM-P071','business-process','Employee Engagement and Participation','Engagement strategy','To what extent is engagement strategy formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-071',NULL,'OCM Process Assessment'),
  (72,'OCM-P072','business-process','Employee Engagement and Participation','Town halls','To what extent is town halls formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-072',NULL,'OCM Process Assessment'),
  (73,'OCM-P073','business-process','Employee Engagement and Participation','Focus groups','To what extent is focus groups formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-073',NULL,'OCM Process Assessment'),
  (74,'OCM-P074','business-process','Employee Engagement and Participation','Pulse surveys','To what extent is pulse surveys formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-074',NULL,'OCM Process Assessment'),
  (75,'OCM-P075','business-process','Employee Engagement and Participation','Feedback analysis','To what extent is feedback analysis formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-075',NULL,'OCM Process Assessment'),
  (76,'OCM-P076','business-process','Employee Engagement and Participation','Employee participation','To what extent is employee participation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-076',NULL,'OCM Process Assessment'),
  (77,'OCM-P077','business-process','Employee Engagement and Participation','Engagement follow-up','To what extent is engagement follow-up formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-11','tsg-ocm-bp-item-077',NULL,'OCM Process Assessment'),
  (78,'OCM-P078','business-process','Organizational Design and Workforce Transition','Organizational structure','To what extent is organizational structure formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-078',NULL,'OCM Process Assessment'),
  (79,'OCM-P079','business-process','Organizational Design and Workforce Transition','Workforce impact','To what extent is workforce impact formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-079',NULL,'OCM Process Assessment'),
  (80,'OCM-P080','business-process','Organizational Design and Workforce Transition','Position mapping','To what extent is position mapping formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-080',NULL,'OCM Process Assessment'),
  (81,'OCM-P081','business-process','Organizational Design and Workforce Transition','Reporting structure','To what extent is reporting structure formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-081',NULL,'OCM Process Assessment'),
  (82,'OCM-P082','business-process','Organizational Design and Workforce Transition','Job redesign','To what extent is job redesign formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-082',NULL,'OCM Process Assessment'),
  (83,'OCM-P083','business-process','Organizational Design and Workforce Transition','Transition planning','To what extent is transition planning formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-083',NULL,'OCM Process Assessment'),
  (84,'OCM-P084','business-process','Organizational Design and Workforce Transition','Workforce capacity','To what extent is workforce capacity formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-12','tsg-ocm-bp-item-084',NULL,'OCM Process Assessment'),
  (85,'OCM-P085','business-process','User Adoption Management','Adoption baseline','To what extent is adoption baseline formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-085',NULL,'OCM Process Assessment'),
  (86,'OCM-P086','business-process','User Adoption Management','Adoption targets','To what extent is adoption targets formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-086',NULL,'OCM Process Assessment'),
  (87,'OCM-P087','business-process','User Adoption Management','Usage monitoring','To what extent is  usage monitoring formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-087',NULL,'OCM Process Assessment'),
  (88,'OCM-P088','business-process','User Adoption Management','User behavior','To what extent is user behavior formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-088',NULL,'OCM Process Assessment'),
  (89,'OCM-P089','business-process','User Adoption Management','Adoption barriers','To what extent is adoption barriers formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-089',NULL,'OCM Process Assessment'),
  (90,'OCM-P090','business-process','User Adoption Management','Adoption improvement','To what extent is adoption improvement formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-090',NULL,'OCM Process Assessment'),
  (91,'OCM-P091','business-process','User Adoption Management','Role-based adoption','To what extent is role-based adoption formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-13','tsg-ocm-bp-item-091',NULL,'OCM Process Assessment'),
  (92,'OCM-P092','business-process','Change Governance and Performance Management','Governance charter','To what extent is governance charter formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-092',NULL,'OCM Process Assessment'),
  (93,'OCM-P093','business-process','Change Governance and Performance Management','Decision rights','To what extent is decision rights formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-093',NULL,'OCM Process Assessment'),
  (94,'OCM-P094','business-process','Change Governance and Performance Management','KPI reporting','To what extent is kpi reporting formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-094',NULL,'OCM Process Assessment'),
  (95,'OCM-P095','business-process','Change Governance and Performance Management','Risk register','To what extent is risk register formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-095',NULL,'OCM Process Assessment'),
  (96,'OCM-P096','business-process','Change Governance and Performance Management','Issue register','To what extent is issue register formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-096',NULL,'OCM Process Assessment'),
  (97,'OCM-P097','business-process','Change Governance and Performance Management','Executive reporting','To what extent is executive reporting formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-097',NULL,'OCM Process Assessment'),
  (98,'OCM-P098','business-process','Change Governance and Performance Management','Governance cadence','To what extent is governance cadence formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-14','tsg-ocm-bp-item-098',NULL,'OCM Process Assessment'),
  (99,'OCM-P099','business-process','Business Readiness and Go-Live Preparation','Business readiness checklist','To what extent is business readiness checklist formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-099',NULL,'OCM Process Assessment'),
  (100,'OCM-P100','business-process','Business Readiness and Go-Live Preparation','User readiness','To what extent is user readiness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-100',NULL,'OCM Process Assessment'),
  (101,'OCM-P101','business-process','Business Readiness and Go-Live Preparation','Training completion','To what extent is training completion formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-101',NULL,'OCM Process Assessment'),
  (102,'OCM-P102','business-process','Business Readiness and Go-Live Preparation','Communications readiness','To what extent is communications readiness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-102',NULL,'OCM Process Assessment'),
  (103,'OCM-P103','business-process','Business Readiness and Go-Live Preparation','Support readiness','To what extent is support readiness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-103',NULL,'OCM Process Assessment'),
  (104,'OCM-P104','business-process','Business Readiness and Go-Live Preparation','Go-live approval','To what extent is go-live approval formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-104',NULL,'OCM Process Assessment'),
  (105,'OCM-P105','business-process','Business Readiness and Go-Live Preparation','Cutover communications','To what extent is cutover communications formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-15','tsg-ocm-bp-item-105',NULL,'OCM Process Assessment'),
  (106,'OCM-P106','business-process','Hypercare and Post-Go-Live Support','Hypercare plan','To what extent is hypercare plan formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-106',NULL,'OCM Process Assessment'),
  (107,'OCM-P107','business-process','Hypercare and Post-Go-Live Support','User support model','To what extent is user support model formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-107',NULL,'OCM Process Assessment'),
  (108,'OCM-P108','business-process','Hypercare and Post-Go-Live Support','Issue escalation','To what extent is issue escalation formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-108',NULL,'OCM Process Assessment'),
  (109,'OCM-P109','business-process','Hypercare and Post-Go-Live Support','Knowledge transfer','To what extent is knowledge transfer formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-109',NULL,'OCM Process Assessment'),
  (110,'OCM-P110','business-process','Hypercare and Post-Go-Live Support','Refresher training','To what extent is refresher training formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-110',NULL,'OCM Process Assessment'),
  (111,'OCM-P111','business-process','Hypercare and Post-Go-Live Support','Stabilization reporting','To what extent is stabilization reporting formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-111',NULL,'OCM Process Assessment'),
  (112,'OCM-P112','business-process','Hypercare and Post-Go-Live Support','Hypercare exit','To what extent is hypercare exit formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-16','tsg-ocm-bp-item-112',NULL,'OCM Process Assessment'),
  (113,'OCM-P113','business-process','Benefits Realization and Change Sustainability','Benefits baseline','To what extent is benefits baseline formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-113',NULL,'OCM Process Assessment'),
  (114,'OCM-P114','business-process','Benefits Realization and Change Sustainability','Expected benefits','To what extent is expected benefits formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-114',NULL,'OCM Process Assessment'),
  (115,'OCM-P115','business-process','Benefits Realization and Change Sustainability','Realized benefits','To what extent is realized benefits formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-115',NULL,'OCM Process Assessment'),
  (116,'OCM-P116','business-process','Benefits Realization and Change Sustainability','Adoption-to-value linkage','To what extent is adoption-to-value linkage formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-116',NULL,'OCM Process Assessment'),
  (117,'OCM-P117','business-process','Benefits Realization and Change Sustainability','Sustainability assessment','To what extent is sustainability assessment formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-117',NULL,'OCM Process Assessment'),
  (118,'OCM-P118','business-process','Benefits Realization and Change Sustainability','Continuous improvement','To what extent is continuous improvement formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-118',NULL,'OCM Process Assessment'),
  (119,'OCM-P119','business-process','Benefits Realization and Change Sustainability','Benefits ownership','To what extent is benefits ownership formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-17','tsg-ocm-bp-item-119',NULL,'OCM Process Assessment'),
  (120,'OCM-P120','business-process','Culture and Behavioral Transformation','Cultural readiness','To what extent is cultural readiness formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-120',NULL,'OCM Process Assessment'),
  (121,'OCM-P121','business-process','Culture and Behavioral Transformation','Leadership behaviors','To what extent is leadership behaviors formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-121',NULL,'OCM Process Assessment'),
  (122,'OCM-P122','business-process','Culture and Behavioral Transformation','Accountability culture','To what extent is accountability culture formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-122',NULL,'OCM Process Assessment'),
  (123,'OCM-P123','business-process','Culture and Behavioral Transformation','Collaboration','To what extent is collaboration formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-123',NULL,'OCM Process Assessment'),
  (124,'OCM-P124','business-process','Culture and Behavioral Transformation','Employee mindset','To what extent is employee mindset formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-124',NULL,'OCM Process Assessment'),
  (125,'OCM-P125','business-process','Culture and Behavioral Transformation','Behavioral reinforcement','To what extent is behavioral reinforcement formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-125',NULL,'OCM Process Assessment'),
  (126,'OCM-P126','business-process','Culture and Behavioral Transformation','Culture measurement','To what extent is culture measurement formally defined, owned, implemented, measured, and effective ?',3,'tsg-ocm-bp-area-18','tsg-ocm-bp-item-126',NULL,'OCM Process Assessment'),
  (127,'OCM-D001','master-data','Stakeholder Register','Completeness','Is the stakeholder register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-01','OCM Data Assessment'),
  (128,'OCM-D002','master-data','Stakeholder Register','Ownership & governance','Does the stakeholder register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-01','OCM Data Assessment'),
  (129,'OCM-D003','master-data','Stakeholder Register','Accuracy & use','Is the stakeholder register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-01','OCM Data Assessment'),
  (130,'OCM-D004','master-data','Stakeholder Influence Matrix','Completeness','Is the stakeholder influence matrix complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-02','OCM Data Assessment'),
  (131,'OCM-D005','master-data','Stakeholder Influence Matrix','Ownership & governance','Does the stakeholder influence matrix have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-02','OCM Data Assessment'),
  (132,'OCM-D006','master-data','Stakeholder Influence Matrix','Accuracy & use','Is the stakeholder influence matrix validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-02','OCM Data Assessment'),
  (133,'OCM-D007','master-data','Organizational Structure','Completeness','Is the organizational structure complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-03','OCM Data Assessment'),
  (134,'OCM-D008','master-data','Organizational Structure','Ownership & governance','Does the organizational structure have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-03','OCM Data Assessment'),
  (135,'OCM-D009','master-data','Organizational Structure','Accuracy & use','Is the organizational structure validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-03','OCM Data Assessment'),
  (136,'OCM-D010','master-data','Business Role Catalog','Completeness','Is the business role catalog complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-04','OCM Data Assessment'),
  (137,'OCM-D011','master-data','Business Role Catalog','Ownership & governance','Does the business role catalog have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-04','OCM Data Assessment'),
  (138,'OCM-D012','master-data','Business Role Catalog','Accuracy & use','Is the business role catalog validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-04','OCM Data Assessment'),
  (139,'OCM-D013','master-data','Change Impact Register','Completeness','Is the change impact register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-05','OCM Data Assessment'),
  (140,'OCM-D014','master-data','Change Impact Register','Ownership & governance','Does the change impact register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-05','OCM Data Assessment'),
  (141,'OCM-D015','master-data','Change Impact Register','Accuracy & use','Is the change impact register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-05','OCM Data Assessment'),
  (142,'OCM-D016','master-data','Communication Matrix','Completeness','Is the communication matrix complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-06','OCM Data Assessment'),
  (143,'OCM-D017','master-data','Communication Matrix','Ownership & governance','Does the communication matrix have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-06','OCM Data Assessment'),
  (144,'OCM-D018','master-data','Communication Matrix','Accuracy & use','Is the communication matrix validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-06','OCM Data Assessment'),
  (145,'OCM-D019','master-data','Communication Calendar','Completeness','Is the communication calendar complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-07','OCM Data Assessment'),
  (146,'OCM-D020','master-data','Communication Calendar','Ownership & governance','Does the communication calendar have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-07','OCM Data Assessment'),
  (147,'OCM-D021','master-data','Communication Calendar','Accuracy & use','Is the communication calendar validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-07','OCM Data Assessment'),
  (148,'OCM-D022','master-data','Training Needs Matrix','Completeness','Is the training needs matrix complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-08','OCM Data Assessment'),
  (149,'OCM-D023','master-data','Training Needs Matrix','Ownership & governance','Does the training needs matrix have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-08','OCM Data Assessment'),
  (150,'OCM-D024','master-data','Training Needs Matrix','Accuracy & use','Is the training needs matrix validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-08','OCM Data Assessment'),
  (151,'OCM-D025','master-data','Training Curriculum Catalog','Completeness','Is the training curriculum catalog complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-09','OCM Data Assessment'),
  (152,'OCM-D026','master-data','Training Curriculum Catalog','Ownership & governance','Does the training curriculum catalog have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-09','OCM Data Assessment'),
  (153,'OCM-D027','master-data','Training Curriculum Catalog','Accuracy & use','Is the training curriculum catalog validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-09','OCM Data Assessment'),
  (154,'OCM-D028','master-data','Training Completion Records','Completeness','Is the training completion records complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-10','OCM Data Assessment'),
  (155,'OCM-D029','master-data','Training Completion Records','Ownership & governance','Does the training completion records have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-10','OCM Data Assessment'),
  (156,'OCM-D030','master-data','Training Completion Records','Accuracy & use','Is the training completion records validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-10','OCM Data Assessment'),
  (157,'OCM-D031','master-data','Readiness Assessment Register','Completeness','Is the readiness assessment register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-11','OCM Data Assessment'),
  (158,'OCM-D032','master-data','Readiness Assessment Register','Ownership & governance','Does the readiness assessment register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-11','OCM Data Assessment'),
  (159,'OCM-D033','master-data','Readiness Assessment Register','Accuracy & use','Is the readiness assessment register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-11','OCM Data Assessment'),
  (160,'OCM-D034','master-data','Resistance Register','Completeness','Is the resistance register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-12','OCM Data Assessment'),
  (161,'OCM-D035','master-data','Resistance Register','Ownership & governance','Does the resistance register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-12','OCM Data Assessment'),
  (162,'OCM-D036','master-data','Resistance Register','Accuracy & use','Is the resistance register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-12','OCM Data Assessment'),
  (163,'OCM-D037','master-data','Change Champion Register','Completeness','Is the change champion register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-13','OCM Data Assessment'),
  (164,'OCM-D038','master-data','Change Champion Register','Ownership & governance','Does the change champion register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-13','OCM Data Assessment'),
  (165,'OCM-D039','master-data','Change Champion Register','Accuracy & use','Is the change champion register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-13','OCM Data Assessment'),
  (166,'OCM-D040','master-data','OCM Risk Register','Completeness','Is the ocm risk register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-14','OCM Data Assessment'),
  (167,'OCM-D041','master-data','OCM Risk Register','Ownership & governance','Does the ocm risk register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-14','OCM Data Assessment'),
  (168,'OCM-D042','master-data','OCM Risk Register','Accuracy & use','Is the ocm risk register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-14','OCM Data Assessment'),
  (169,'OCM-D043','master-data','OCM Issue Register','Completeness','Is the ocm issue register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-15','OCM Data Assessment'),
  (170,'OCM-D044','master-data','OCM Issue Register','Ownership & governance','Does the ocm issue register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-15','OCM Data Assessment'),
  (171,'OCM-D045','master-data','OCM Issue Register','Accuracy & use','Is the ocm issue register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-15','OCM Data Assessment'),
  (172,'OCM-D046','master-data','OCM KPI Catalog','Completeness','Is the ocm kpi catalog complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-16','OCM Data Assessment'),
  (173,'OCM-D047','master-data','OCM KPI Catalog','Ownership & governance','Does the ocm kpi catalog have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-16','OCM Data Assessment'),
  (174,'OCM-D048','master-data','OCM KPI Catalog','Accuracy & use','Is the ocm kpi catalog validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-16','OCM Data Assessment'),
  (175,'OCM-D049','master-data','User Adoption Dashboard','Completeness','Is the user adoption dashboard complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-17','OCM Data Assessment'),
  (176,'OCM-D050','master-data','User Adoption Dashboard','Ownership & governance','Does the user adoption dashboard have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-17','OCM Data Assessment'),
  (177,'OCM-D051','master-data','User Adoption Dashboard','Accuracy & use','Is the user adoption dashboard validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-17','OCM Data Assessment'),
  (178,'OCM-D052','master-data','Business Benefits Register','Completeness','Is the business benefits register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-18','OCM Data Assessment'),
  (179,'OCM-D053','master-data','Business Benefits Register','Ownership & governance','Does the business benefits register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-18','OCM Data Assessment'),
  (180,'OCM-D054','master-data','Business Benefits Register','Accuracy & use','Is the business benefits register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-18','OCM Data Assessment'),
  (181,'OCM-D055','master-data','Business Process Catalog','Completeness','Is the business process catalog complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-19','OCM Data Assessment'),
  (182,'OCM-D056','master-data','Business Process Catalog','Ownership & governance','Does the business process catalog have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-19','OCM Data Assessment'),
  (183,'OCM-D057','master-data','Business Process Catalog','Accuracy & use','Is the business process catalog validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-19','OCM Data Assessment'),
  (184,'OCM-D058','master-data','RACI Matrix','Completeness','Is the raci matrix complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-20','OCM Data Assessment'),
  (185,'OCM-D059','master-data','RACI Matrix','Ownership & governance','Does the raci matrix have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-20','OCM Data Assessment'),
  (186,'OCM-D060','master-data','RACI Matrix','Accuracy & use','Is the raci matrix validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-20','OCM Data Assessment'),
  (187,'OCM-D061','master-data','OCM Resource Plan','Completeness','Is the ocm resource plan complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-21','OCM Data Assessment'),
  (188,'OCM-D062','master-data','OCM Resource Plan','Ownership & governance','Does the ocm resource plan have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-21','OCM Data Assessment'),
  (189,'OCM-D063','master-data','OCM Resource Plan','Accuracy & use','Is the ocm resource plan validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-21','OCM Data Assessment'),
  (190,'OCM-D064','master-data','Organizational Readiness Scorecard','Completeness','Is the organizational readiness scorecard complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-22','OCM Data Assessment'),
  (191,'OCM-D065','master-data','Organizational Readiness Scorecard','Ownership & governance','Does the organizational readiness scorecard have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-22','OCM Data Assessment'),
  (192,'OCM-D066','master-data','Organizational Readiness Scorecard','Accuracy & use','Is the organizational readiness scorecard validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-22','OCM Data Assessment'),
  (193,'OCM-D067','master-data','Go-Live Readiness Checklist','Completeness','Is the go-live readiness checklist complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-23','OCM Data Assessment'),
  (194,'OCM-D068','master-data','Go-Live Readiness Checklist','Ownership & governance','Does the go-live readiness checklist have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-23','OCM Data Assessment'),
  (195,'OCM-D069','master-data','Go-Live Readiness Checklist','Accuracy & use','Is the go-live readiness checklist validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-23','OCM Data Assessment'),
  (196,'OCM-D070','master-data','Hypercare Support Register','Completeness','Is the hypercare support register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-24','OCM Data Assessment'),
  (197,'OCM-D071','master-data','Hypercare Support Register','Ownership & governance','Does the hypercare support register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-24','OCM Data Assessment'),
  (198,'OCM-D072','master-data','Hypercare Support Register','Accuracy & use','Is the hypercare support register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-24','OCM Data Assessment'),
  (199,'OCM-D073','master-data','Lessons Learned Register','Completeness','Is the lessons learned register complete, current, and sufficiently comprehensive for impacted  stakeholders?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-25','OCM Data Assessment'),
  (200,'OCM-D074','master-data','Lessons Learned Register','Ownership & governance','Does the lessons learned register have an assigned owner, documented controls, and an approved maintenance process?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-25','OCM Data Assessment'),
  (201,'OCM-D075','master-data','Lessons Learned Register','Accuracy & use','Is the lessons learned register validated and routinely used to inform  change decisions?',3,'tsg-ocm-md-area',NULL,'tsg-ocm-md-object-25','OCM Data Assessment');

DO $validate_source$
BEGIN
 IF (SELECT count(*) FROM pg_temp.tsg_ocm_import)<>201
 OR (SELECT count(*) FROM pg_temp.tsg_ocm_import WHERE element_id='business-process')<>126
 OR (SELECT count(*) FROM pg_temp.tsg_ocm_import WHERE element_id='master-data')<>75
 OR (SELECT count(DISTINCT category_id) FROM pg_temp.tsg_ocm_import WHERE element_id='business-process')<>18
 OR (SELECT count(DISTINCT object_id) FROM pg_temp.tsg_ocm_import WHERE element_id='master-data')<>25
 OR EXISTS (SELECT 1 FROM pg_temp.tsg_ocm_import WHERE
  length(btrim(question_text))<20 OR right(btrim(question_text),1)<>'?'
  OR length(group_name)>150 OR length(detail_name)>150 OR length(question_text)>4000
  OR criticality<>3
  OR (element_id='business-process' AND (question_id !~ '^OCM-P[0-9]{3}$'
    OR source_sheet<>'OCM Process Assessment' OR subprocess_id IS NULL OR object_id IS NOT NULL
    OR category_id !~ '^tsg-ocm-bp-area-[0-9]{2}$'))
  OR (element_id='master-data' AND (question_id !~ '^OCM-D[0-9]{3}$'
    OR source_sheet<>'OCM Data Assessment' OR subprocess_id IS NOT NULL OR object_id IS NULL
    OR category_id<>'tsg-ocm-md-area')))
 THEN
   RAISE EXCEPTION 'OCM workbook question set invalid or incomplete; no changes made';
 END IF;
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_ocm_import i JOIN public.question_bank b ON b.id=i.question_id
  WHERE b.content->>'importBatch' IS DISTINCT FROM 'tsg-sap-ocm-workbook-20261025'
   OR b.content->>'sourceRecordId' IS DISTINCT FROM i.question_id
   OR b.content->>'domain' IS DISTINCT FROM 'ocm'
   OR b.content->>'domainElementId' IS DISTINCT FROM i.element_id) THEN
   RAISE EXCEPTION 'OCM question ID collides with another question; import aborted';
 END IF;
END;
$validate_source$;

-- Insert the domain without claiming it is one of the five original system domains.
INSERT INTO public.assessment_domains(id,label,description,position,active)
SELECT 'ocm','Organizational Change Management',
 'SAP organizational change strategy, stakeholders, readiness, communication, adoption and data governance.',
 COALESCE((SELECT max(position)+1 FROM public.assessment_domains),0),true
WHERE NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id='ocm');
DO $check_domain$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.assessment_domains
  WHERE id='ocm' AND active AND label='Organizational Change Management') THEN
  RAISE EXCEPTION 'Existing OCM assessment domain conflicts with the new category or is archived';
 END IF;
END;
$check_domain$;

-- Functional areas are top-level Business Processes; their assessment objects are subprocesses.
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT DISTINCT category_id,'management',NULL,group_name,
 'OCM functional area from OCM Process Assessment',''
FROM pg_temp.tsg_ocm_import WHERE element_id='business-process'
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
VALUES('tsg-ocm-md-area','management',NULL,'OCM Data and Governance',
 'OCM governance data objects from OCM Data Assessment','')
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT subprocess_id,'management',category_id,detail_name,
 'Assessment object from OCM Process Assessment',''
FROM pg_temp.tsg_ocm_import WHERE element_id='business-process'
ON CONFLICT(id) DO NOTHING;
DO $verify_processes$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_ocm_import i
  LEFT JOIN public.process_catalog p ON p.id=i.category_id
  WHERE p.id IS NULL OR p.type_id IS DISTINCT FROM 'management' OR p.parent_id IS NOT NULL
   OR p.name IS DISTINCT FROM CASE WHEN i.element_id='business-process' THEN i.group_name ELSE 'OCM Data and Governance' END)
 OR EXISTS (SELECT 1 FROM pg_temp.tsg_ocm_import i
  LEFT JOIN public.process_catalog p ON p.id=i.subprocess_id
  WHERE i.element_id='business-process' AND (p.id IS NULL OR p.type_id IS DISTINCT FROM 'management'
   OR p.parent_id IS DISTINCT FROM i.category_id OR p.name IS DISTINCT FROM i.detail_name)) THEN
   RAISE EXCEPTION 'OCM process catalog ID collision or inconsistent process mapping';
 END IF;
END;
$verify_processes$;

INSERT INTO public.master_data_objects(id,domain_id,category_id,name,description)
SELECT DISTINCT object_id,'ocm','tsg-ocm-md-area',group_name,
 'Data/Governance object from OCM Data Assessment'
FROM pg_temp.tsg_ocm_import WHERE element_id='master-data'
ON CONFLICT(id) DO NOTHING;
DO $verify_objects$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_ocm_import i
  LEFT JOIN public.master_data_objects obj ON obj.id=i.object_id
  WHERE i.element_id='master-data' AND
   (obj.id IS NULL OR obj.domain_id IS DISTINCT FROM 'ocm'
   OR obj.category_id IS DISTINCT FROM i.category_id OR obj.name IS DISTINCT FROM i.group_name)) THEN
   RAISE EXCEPTION 'OCM Master Data Object conflict; import aborted';
 END IF;
END;
$verify_objects$;

-- Append only missing questions. Existing imported records, including admin edits or
-- archived statuses, are not overwritten on re-deployment.
WITH p AS (SELECT COALESCE(max(position),-1)+1 AS first FROM public.question_bank),
missing AS (SELECT i.*,row_number() OVER(ORDER BY ordinal) AS seq
 FROM pg_temp.tsg_ocm_import i
 WHERE NOT EXISTS(SELECT 1 FROM public.question_bank b WHERE b.id=i.question_id))
INSERT INTO public.question_bank(id,content,position,active)
SELECT i.question_id,jsonb_build_object(
  'id',i.question_id,'domain','ocm','subcategory',i.detail_name,
  'question',i.question_text,'responseType','maturity','weight',i.criticality,
  'sourceCriticality',i.criticality,
  'quickAssessment',i.question_id=ANY(ARRAY['OCM-P001','OCM-P015','OCM-P029','OCM-P043','OCM-P057','OCM-P071','OCM-P085','OCM-P099','OCM-P113']),
  'detailedAssessment',true,'required',true,'allowComments',true,
  'notApplicableAllowed',true,'scoringRule','standard',
  'processTypeId','management','processCategoryId',i.category_id,
  'processCategoryName',CASE WHEN i.element_id='business-process' THEN i.group_name ELSE 'OCM Data and Governance' END,
  'domainElementId',i.element_id,
  'domainElementName',CASE WHEN i.element_id='business-process' THEN 'Business Process' ELSE 'Master Data' END,
  'classificationNeedsReview',true,
  'sourceWorkbook','TSG_SAP_OCM_Assessment_Workbook.xlsx',
  'sourceWorksheet',i.source_sheet,'sourceSheet',i.source_sheet,
  'sourceRecordId',i.question_id,'sourceAssessmentGroup',i.group_name,
  'sourceAssessmentDetail',i.detail_name,
  'sourceQuestionOrigin','verbatim from source worksheet',
  'importBatch','tsg-sap-ocm-workbook-20261025'
 ) || CASE WHEN i.element_id='business-process' THEN
  jsonb_build_object('subprocessId',i.subprocess_id,'subprocessName',i.detail_name)
  ELSE jsonb_build_object('dataObjectId',i.object_id,'dataObjectName',i.group_name,
     'sourceControlDimension',i.detail_name) END,
 p.first+i.seq-1,true
FROM missing i CROSS JOIN p
ON CONFLICT(id) DO NOTHING;

DO $verify_import$
BEGIN
 IF (SELECT count(*) FROM public.question_bank b
    JOIN pg_temp.tsg_ocm_import i ON i.question_id=b.id
    WHERE b.content->>'domain'='ocm'
      AND b.content->>'importBatch'='tsg-sap-ocm-workbook-20261025'
      AND b.content->>'sourceRecordId'=i.question_id
      AND b.content->>'domainElementId'=i.element_id)<>201 THEN
   RAISE EXCEPTION 'OCM import incomplete; transaction rolled back';
 END IF;
END;
$verify_import$;
COMMIT;
