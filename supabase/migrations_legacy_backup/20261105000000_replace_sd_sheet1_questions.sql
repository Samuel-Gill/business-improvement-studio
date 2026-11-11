-- Replace the legacy SD question bank with the 130 questions from Sheet1 of
-- TSG SD Assessment_Workbook.xlsx. This is a deliberate, irreversible deletion of
-- OLD question-bank records, NOT of assessment snapshots, answers, or reports.
-- The workbook includes 80 Business Process, 40 Master Data, and 10 SD-specific
-- Integration questions. Other integration records (FI/MM, etc.) are untouched.
-- Back up your database before deployment. Run during a quiet maintenance window.
-- New source IDs are namespaced to avoid overwriting historical question IDs.
BEGIN;

DO $requirements$
BEGIN
  IF to_regclass('public.question_bank') IS NULL OR
     to_regclass('public.process_catalog') IS NULL OR
     to_regclass('public.master_data_objects') IS NULL OR
     to_regclass('public.question_classification_options') IS NULL THEN
     RAISE EXCEPTION 'SD refresh requires the existing assessment and classification schema';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id='sales-distribution' AND active)
     OR NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id='integration' AND active)
     OR NOT EXISTS (SELECT 1 FROM public.process_types WHERE id='operational')
     OR NOT EXISTS (SELECT 1 FROM public.process_types WHERE id='support') THEN
     RAISE EXCEPTION 'Sales & Distribution / Integration or process types are missing or archived';
  END IF;
  IF (SELECT count(*) FROM public.question_classification_options
     WHERE kind='domain_element' AND id IN ('business-process','master-data','integration'))<>3 THEN
     RAISE EXCEPTION 'Required domain elements are missing';
  END IF;
END $requirements$;

LOCK TABLE public.question_bank, public.process_catalog, public.master_data_objects,
 public.assessment_domains IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE tsg_sd_refresh (
  ordinal integer PRIMARY KEY, question_id text UNIQUE NOT NULL,
  source_id text UNIQUE NOT NULL, source_row integer UNIQUE NOT NULL,
  domain_id text NOT NULL, element_id text NOT NULL,
  process_type_id text NOT NULL, group_name text NOT NULL, detail_name text NOT NULL,
  question_text text NOT NULL, category_id text NOT NULL, detail_id text UNIQUE NOT NULL
) ON COMMIT DROP;
INSERT INTO pg_temp.tsg_sd_refresh VALUES
  ('1','SDR2-001','SD-001','4','sales-distribution','business-process','operational','Sales and Pre-Sales','Customer Inquiry Management','Is customer inquiry management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-001'),
  ('2','SDR2-002','SD-002','5','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Quotation Management','Is sales quotation management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-002'),
  ('3','SDR2-003','SD-003','6','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Opportunity Integration','Is sales opportunity integration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-003'),
  ('4','SDR2-004','SD-004','7','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Processing','Is sales order processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-004'),
  ('5','SDR2-005','SD-005','8','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Availability Check','Is sales order availability check documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-005'),
  ('6','SDR2-006','SD-006','9','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Credit Check','Is sales order credit check documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-006'),
  ('7','SDR2-007','SD-007','10','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Rejection','Is sales order rejection documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-007'),
  ('8','SDR2-008','SD-008','11','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Blocking and Release','Is sales order blocking and release documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-008'),
  ('9','SDR2-009','SD-009','12','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Change Management','Is sales order change management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-009'),
  ('10','SDR2-010','SD-010','13','sales-distribution','business-process','operational','Sales and Pre-Sales','Sales Order Monitoring','Is sales order monitoring documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-01','tsg-sdr2-bp-item-010'),
  ('11','SDR2-011','SD-011','14','sales-distribution','business-process','operational','Contracts and Scheduling','Quantity Contract Management','Is quantity contract management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-011'),
  ('12','SDR2-012','SD-012','15','sales-distribution','business-process','operational','Contracts and Scheduling','Value Contract Management','Is value contract management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-012'),
  ('13','SDR2-013','SD-013','16','sales-distribution','business-process','operational','Contracts and Scheduling','Contract Release Orders','Is contract release orders documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-013'),
  ('14','SDR2-014','SD-014','17','sales-distribution','business-process','operational','Contracts and Scheduling','Contract Renewal and Expiration','Is contract renewal and expiration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-014'),
  ('15','SDR2-015','SD-015','18','sales-distribution','business-process','operational','Contracts and Scheduling','Scheduling Agreement Management','Is scheduling agreement management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-015'),
  ('16','SDR2-016','SD-016','19','sales-distribution','business-process','operational','Contracts and Scheduling','Scheduling Agreement Releases','Is scheduling agreement releases documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-016'),
  ('17','SDR2-017','SD-017','20','sales-distribution','business-process','operational','Contracts and Scheduling','Customer Consignment Agreements','Is customer consignment agreements documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-017'),
  ('18','SDR2-018','SD-018','21','sales-distribution','business-process','operational','Contracts and Scheduling','Contract Compliance Monitoring','Is contract compliance monitoring documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-02','tsg-sdr2-bp-item-018'),
  ('19','SDR2-019','SD-019','22','sales-distribution','business-process','operational','Pricing and Commercial','Sales Price Determination','Is sales price determination documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-019'),
  ('20','SDR2-020','SD-020','23','sales-distribution','business-process','operational','Pricing and Commercial','Discount Management','Is discount management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-020'),
  ('21','SDR2-021','SD-021','24','sales-distribution','business-process','operational','Pricing and Commercial','Surcharge Management','Is surcharge management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-021'),
  ('22','SDR2-022','SD-022','25','sales-distribution','business-process','operational','Pricing and Commercial','Promotional Pricing','Is promotional pricing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-022'),
  ('23','SDR2-023','SD-023','26','sales-distribution','business-process','operational','Pricing and Commercial','Customer-Specific Pricing','Is customer-specific pricing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-023'),
  ('24','SDR2-024','SD-024','27','sales-distribution','business-process','operational','Pricing and Commercial','Tax Determination','Is tax determination documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-024'),
  ('25','SDR2-025','SD-025','28','sales-distribution','business-process','operational','Pricing and Commercial','Freight Pricing','Is freight pricing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-025'),
  ('26','SDR2-026','SD-026','29','sales-distribution','business-process','operational','Pricing and Commercial','Pricing Approval and Exceptions','Is pricing approval and exceptions documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-026'),
  ('27','SDR2-027','SD-027','30','sales-distribution','business-process','operational','Pricing and Commercial','Rebate and Settlement Management','Is rebate and settlement management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-03','tsg-sdr2-bp-item-027'),
  ('28','SDR2-028','SD-028','31','sales-distribution','business-process','operational','Delivery and Shipping','Outbound Delivery Creation','Is outbound delivery creation documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-028'),
  ('29','SDR2-029','SD-029','32','sales-distribution','business-process','operational','Delivery and Shipping','Delivery Scheduling','Is delivery scheduling documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-029'),
  ('30','SDR2-030','SD-030','33','sales-distribution','business-process','operational','Delivery and Shipping','Delivery Availability Confirmation','Is delivery availability confirmation documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-030'),
  ('31','SDR2-031','SD-031','34','sales-distribution','business-process','operational','Delivery and Shipping','Picking','Is picking documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-031'),
  ('32','SDR2-032','SD-032','35','sales-distribution','business-process','operational','Delivery and Shipping','Packing','Is packing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-032'),
  ('33','SDR2-033','SD-033','36','sales-distribution','business-process','operational','Delivery and Shipping','Shipping Point Determination','Is shipping point determination documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-033'),
  ('34','SDR2-034','SD-034','37','sales-distribution','business-process','operational','Delivery and Shipping','Route Determination','Is route determination documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-034'),
  ('35','SDR2-035','SD-035','38','sales-distribution','business-process','operational','Delivery and Shipping','Shipment and Transportation Integration','Is shipment and transportation integration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-035'),
  ('36','SDR2-036','SD-036','39','sales-distribution','business-process','operational','Delivery and Shipping','Post Goods Issue (PGI)','Is post goods issue (pgi) documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-036'),
  ('37','SDR2-037','SD-037','40','sales-distribution','business-process','operational','Delivery and Shipping','Proof of Delivery','Is proof of delivery documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-037'),
  ('38','SDR2-038','SD-038','41','sales-distribution','business-process','operational','Delivery and Shipping','Delivery Exception Management','Is delivery exception management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-038'),
  ('39','SDR2-039','SD-039','42','sales-distribution','business-process','operational','Delivery and Shipping','Partial and Complete Delivery Management','Is partial and complete delivery management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-04','tsg-sdr2-bp-item-039'),
  ('40','SDR2-040','SD-040','43','sales-distribution','business-process','operational','Billing and FI Integration','Invoice Creation','Is invoice creation documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-040'),
  ('41','SDR2-041','SD-041','44','sales-distribution','business-process','operational','Billing and FI Integration','Billing Due List Processing','Is billing due list processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-041'),
  ('42','SDR2-042','SD-042','45','sales-distribution','business-process','operational','Billing and FI Integration','Credit Memo Processing','Is credit memo processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-042'),
  ('43','SDR2-043','SD-043','46','sales-distribution','business-process','operational','Billing and FI Integration','Debit Memo Processing','Is debit memo processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-043'),
  ('44','SDR2-044','SD-044','47','sales-distribution','business-process','operational','Billing and FI Integration','Invoice Cancellation','Is invoice cancellation documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-044'),
  ('45','SDR2-045','SD-045','48','sales-distribution','business-process','operational','Billing and FI Integration','Pro Forma Billing','Is pro forma billing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-045'),
  ('46','SDR2-046','SD-046','49','sales-distribution','business-process','operational','Billing and FI Integration','Billing Plan Management','Is billing plan management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-046'),
  ('47','SDR2-047','SD-047','50','sales-distribution','business-process','operational','Billing and FI Integration','Revenue Account Determination','Is revenue account determination documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-047'),
  ('48','SDR2-048','SD-048','51','sales-distribution','business-process','operational','Billing and FI Integration','FI-AR Integration','Is fi-ar integration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-048'),
  ('49','SDR2-049','SD-049','52','sales-distribution','business-process','operational','Billing and FI Integration','Intercompany Billing','Is intercompany billing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-049'),
  ('50','SDR2-050','SD-050','53','sales-distribution','business-process','operational','Billing and FI Integration','Billing Block and Release','Is billing block and release documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-05','tsg-sdr2-bp-item-050'),
  ('51','SDR2-051','SD-051','54','sales-distribution','business-process','operational','Returns and After-Sales','Customer Returns Management','Is customer returns management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-051'),
  ('52','SDR2-052','SD-052','55','sales-distribution','business-process','operational','Returns and After-Sales','Return Authorization','Is return authorization documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-052'),
  ('53','SDR2-053','SD-053','56','sales-distribution','business-process','operational','Returns and After-Sales','Returns Delivery Processing','Is returns delivery processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-053'),
  ('54','SDR2-054','SD-054','57','sales-distribution','business-process','operational','Returns and After-Sales','Refund and Credit Processing','Is refund and credit processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-054'),
  ('55','SDR2-055','SD-055','58','sales-distribution','business-process','operational','Returns and After-Sales','Customer Complaint Management','Is customer complaint management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-055'),
  ('56','SDR2-056','SD-056','59','sales-distribution','business-process','operational','Returns and After-Sales','Warranty Claim Integration','Is warranty claim integration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-056'),
  ('57','SDR2-057','SD-057','60','sales-distribution','business-process','operational','Returns and After-Sales','Free-of-Charge Delivery','Is free-of-charge delivery documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-057'),
  ('58','SDR2-058','SD-058','61','sales-distribution','business-process','operational','Returns and After-Sales','Subsequent Delivery Free of Charge','Is subsequent delivery free of charge documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-06','tsg-sdr2-bp-item-058'),
  ('59','SDR2-059','SD-059','62','sales-distribution','business-process','operational','Special Sales','Third-Party Sales','Is third-party sales documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-059'),
  ('60','SDR2-060','SD-060','63','sales-distribution','business-process','operational','Special Sales','Individual Purchase Order Processing','Is individual purchase order processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-060'),
  ('61','SDR2-061','SD-061','64','sales-distribution','business-process','operational','Special Sales','Make-to-Order Sales','Is make-to-order sales documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-061'),
  ('62','SDR2-062','SD-062','65','sales-distribution','business-process','operational','Special Sales','Customer Consignment Fill-Up','Is customer consignment fill-up documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-062'),
  ('63','SDR2-063','SD-063','66','sales-distribution','business-process','operational','Special Sales','Customer Consignment Issue','Is customer consignment issue documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-063'),
  ('64','SDR2-064','SD-064','67','sales-distribution','business-process','operational','Special Sales','Customer Consignment Return','Is customer consignment return documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-064'),
  ('65','SDR2-065','SD-065','68','sales-distribution','business-process','operational','Special Sales','Customer Consignment Pick-Up','Is customer consignment pick-up documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-065'),
  ('66','SDR2-066','SD-066','69','sales-distribution','business-process','operational','Special Sales','Intercompany Sales','Is intercompany sales documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-066'),
  ('67','SDR2-067','SD-067','70','sales-distribution','business-process','operational','Special Sales','Cross-Company Delivery Processing','Is cross-company delivery processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-067'),
  ('68','SDR2-068','SD-068','71','sales-distribution','business-process','operational','Special Sales','Export Sales Processing','Is export sales processing documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-068'),
  ('69','SDR2-069','SD-069','72','sales-distribution','business-process','operational','Special Sales','Import/Export Compliance Integration','Is import/export compliance integration documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-069'),
  ('70','SDR2-070','SD-070','73','sales-distribution','business-process','operational','Special Sales','Cash Sales','Is cash sales documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-070'),
  ('71','SDR2-071','SD-071','74','sales-distribution','business-process','operational','Special Sales','Rush Orders','Is rush orders documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-07','tsg-sdr2-bp-item-071'),
  ('72','SDR2-072','SD-072','75','sales-distribution','business-process','operational','Reporting and Controls','Sales Performance Reporting','Is sales performance reporting documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-072'),
  ('73','SDR2-073','SD-073','76','sales-distribution','business-process','operational','Reporting and Controls','Open Sales Order Reporting','Is open sales order reporting documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-073'),
  ('74','SDR2-074','SD-074','77','sales-distribution','business-process','operational','Reporting and Controls','Sales Backlog Management','Is sales backlog management documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-074'),
  ('75','SDR2-075','SD-075','78','sales-distribution','business-process','operational','Reporting and Controls','Delivery Performance Reporting','Is delivery performance reporting documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-075'),
  ('76','SDR2-076','SD-076','79','sales-distribution','business-process','operational','Reporting and Controls','Sales Margin Analysis','Is sales margin analysis documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-076'),
  ('77','SDR2-077','SD-077','80','sales-distribution','business-process','operational','Reporting and Controls','Customer Sales Analysis','Is customer sales analysis documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-077'),
  ('78','SDR2-078','SD-078','81','sales-distribution','business-process','operational','Reporting and Controls','Pricing Compliance Monitoring','Is pricing compliance monitoring documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-078'),
  ('79','SDR2-079','SD-079','82','sales-distribution','business-process','operational','Reporting and Controls','Billing Accuracy Monitoring','Is billing accuracy monitoring documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-079'),
  ('80','SDR2-080','SD-080','83','sales-distribution','business-process','operational','Reporting and Controls','Sales Process Audit and Controls','Is sales process audit and controls documented, consistently executed, controlled, monitored through KPIs, and supported by  without unnecessary manual work?','tsg-sdr2-bp-area-08','tsg-sdr2-bp-item-080'),
  ('81','SDR2-MD-001','SD-MD-001','87','sales-distribution','master-data','support','Business Partner and Customer','Business Partner','Does business partner have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-001'),
  ('82','SDR2-MD-002','SD-MD-002','88','sales-distribution','master-data','support','Business Partner and Customer','Customer General Data','Does customer general data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-002'),
  ('83','SDR2-MD-003','SD-MD-003','89','sales-distribution','master-data','support','Business Partner and Customer','Customer Sales Area Data','Does customer sales area data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-003'),
  ('84','SDR2-MD-004','SD-MD-004','90','sales-distribution','master-data','support','Business Partner and Customer','Customer Company Code Data','Does customer company code data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-004'),
  ('85','SDR2-MD-005','SD-MD-005','91','sales-distribution','master-data','support','Business Partner and Customer','Customer Partner Functions','Does customer partner functions have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-005'),
  ('86','SDR2-MD-006','SD-MD-006','92','sales-distribution','master-data','support','Business Partner and Customer','Customer Credit Data','Does customer credit data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-006'),
  ('87','SDR2-MD-007','SD-MD-007','93','sales-distribution','master-data','support','Business Partner and Customer','Customer Tax Classification','Does customer tax classification have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-007'),
  ('88','SDR2-MD-008','SD-MD-008','94','sales-distribution','master-data','support','Business Partner and Customer','Customer Shipping Data','Does customer shipping data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-008'),
  ('89','SDR2-MD-009','SD-MD-009','95','sales-distribution','master-data','support','Business Partner and Customer','Customer Payment Terms','Does customer payment terms have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-009'),
  ('90','SDR2-MD-010','SD-MD-010','96','sales-distribution','master-data','support','Business Partner and Customer','Customer Incoterms','Does customer incoterms have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-010'),
  ('91','SDR2-MD-011','SD-MD-011','97','sales-distribution','master-data','support','Business Partner and Customer','Customer Contact Persons','Does customer contact persons have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-011'),
  ('92','SDR2-MD-012','SD-MD-012','98','sales-distribution','master-data','support','Business Partner and Customer','Customer Hierarchies','Does customer hierarchies have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-01','tsg-sdr2-md-object-012'),
  ('93','SDR2-MD-013','SD-MD-013','99','sales-distribution','master-data','support','Material and Product','Material Master – Basic Data','Does material master – basic data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-013'),
  ('94','SDR2-MD-014','SD-MD-014','100','sales-distribution','master-data','support','Material and Product','Material Sales Organization Data','Does material sales organization data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-014'),
  ('95','SDR2-MD-015','SD-MD-015','101','sales-distribution','master-data','support','Material and Product','Material Sales General/Plant Data','Does material sales general/plant data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-015'),
  ('96','SDR2-MD-016','SD-MD-016','102','sales-distribution','master-data','support','Material and Product','Material Tax Classification','Does material tax classification have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-016'),
  ('97','SDR2-MD-017','SD-MD-017','103','sales-distribution','master-data','support','Material and Product','Material Availability Data','Does material availability data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-017'),
  ('98','SDR2-MD-018','SD-MD-018','104','sales-distribution','master-data','support','Material and Product','Material Item Category Group','Does material item category group have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-018'),
  ('99','SDR2-MD-019','SD-MD-019','105','sales-distribution','master-data','support','Material and Product','Material Transportation Group','Does material transportation group have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-019'),
  ('100','SDR2-MD-020','SD-MD-020','106','sales-distribution','master-data','support','Material and Product','Material Loading Group','Does material loading group have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-020'),
  ('101','SDR2-MD-021','SD-MD-021','107','sales-distribution','master-data','support','Material and Product','Customer-Material Information Record','Does customer-material information record have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-021'),
  ('102','SDR2-MD-022','SD-MD-022','108','sales-distribution','master-data','support','Material and Product','Product Hierarchy','Does product hierarchy have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-022'),
  ('103','SDR2-MD-023','SD-MD-023','109','sales-distribution','master-data','support','Material and Product','Material Units of Measure','Does material units of measure have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-02','tsg-sdr2-md-object-023'),
  ('104','SDR2-MD-024','SD-MD-024','110','sales-distribution','master-data','support','Pricing Conditions','Base Price Condition Records','Does base price condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-024'),
  ('105','SDR2-MD-025','SD-MD-025','111','sales-distribution','master-data','support','Pricing Conditions','Customer-Specific Price Records','Does customer-specific price records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-025'),
  ('106','SDR2-MD-026','SD-MD-026','112','sales-distribution','master-data','support','Pricing Conditions','Customer/Material Price Records','Does customer/material price records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-026'),
  ('107','SDR2-MD-027','SD-MD-027','113','sales-distribution','master-data','support','Pricing Conditions','Discount Condition Records','Does discount condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-027'),
  ('108','SDR2-MD-028','SD-MD-028','114','sales-distribution','master-data','support','Pricing Conditions','Surcharge Condition Records','Does surcharge condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-028'),
  ('109','SDR2-MD-029','SD-MD-029','115','sales-distribution','master-data','support','Pricing Conditions','Freight Condition Records','Does freight condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-029'),
  ('110','SDR2-MD-030','SD-MD-030','116','sales-distribution','master-data','support','Pricing Conditions','Tax Condition Records','Does tax condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-030'),
  ('111','SDR2-MD-031','SD-MD-031','117','sales-distribution','master-data','support','Pricing Conditions','Promotional Pricing Records','Does promotional pricing records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-031'),
  ('112','SDR2-MD-032','SD-MD-032','118','sales-distribution','master-data','support','Pricing Conditions','Condition Contract Data','Does condition contract data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-03','tsg-sdr2-md-object-032'),
  ('113','SDR2-MD-033','SD-MD-033','119','sales-distribution','master-data','support','Sales and Delivery','Customer Listing Records','Does customer listing records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-033'),
  ('114','SDR2-MD-034','SD-MD-034','120','sales-distribution','master-data','support','Sales and Delivery','Customer Exclusion Records','Does customer exclusion records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-034'),
  ('115','SDR2-MD-035','SD-MD-035','121','sales-distribution','master-data','support','Sales and Delivery','Material Determination Records','Does material determination records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-035'),
  ('116','SDR2-MD-036','SD-MD-036','122','sales-distribution','master-data','support','Sales and Delivery','Free Goods Condition Records','Does free goods condition records have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-036'),
  ('117','SDR2-MD-037','SD-MD-037','123','sales-distribution','master-data','support','Sales and Delivery','Output Parameter Determination Data','Does output parameter determination data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-037'),
  ('118','SDR2-MD-038','SD-MD-038','124','sales-distribution','master-data','support','Sales and Delivery','Route Master Data','Does route master data have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-038'),
  ('119','SDR2-MD-039','SD-MD-039','125','sales-distribution','master-data','support','Sales and Delivery','Customer Unloading Points','Does customer unloading points have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-039'),
  ('120','SDR2-MD-040','SD-MD-040','126','sales-distribution','master-data','support','Sales and Delivery','Customer Receiving Hours','Does customer receiving hours have a designated data owner, defined standards, validation controls, periodic quality reviews, and a governed change process?','tsg-sdr2-md-area-04','tsg-sdr2-md-object-040'),
  ('121','SDR2-INT-001','SD-INT-001','130','integration','integration','support','Cross-Module Integration','Finance & Accounting','Are interfaces and data flows with  FI documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-001'),
  ('122','SDR2-INT-002','SD-INT-002','131','integration','integration','support','Cross-Module Integration','Controlling','Are interfaces and data flows with  CO documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-002'),
  ('123','SDR2-INT-003','SD-INT-003','132','integration','integration','support','Cross-Module Integration','Materials Management','Are interfaces and data flows with  MM documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-003'),
  ('124','SDR2-INT-004','SD-INT-004','133','integration','integration','support','Cross-Module Integration','Production Planning','Are interfaces and data flows with  PP documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-004'),
  ('125','SDR2-INT-005','SD-INT-005','134','integration','integration','support','Cross-Module Integration','Warehouse Management','Are interfaces and data flows with  EWM / WM documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-005'),
  ('126','SDR2-INT-006','SD-INT-006','135','integration','integration','support','Cross-Module Integration','Transportation Management','Are interfaces and data flows with  TM documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-006'),
  ('127','SDR2-INT-007','SD-INT-007','136','integration','integration','support','Cross-Module Integration','Global Trade','Are interfaces and data flows with  GTS documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-007'),
  ('128','SDR2-INT-008','SD-INT-008','137','integration','integration','support','Cross-Module Integration','Credit Management','Are interfaces and data flows with  Credit Management documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-008'),
  ('129','SDR2-INT-009','SD-INT-009','138','integration','integration','support','Cross-Module Integration','Service Management','Are interfaces and data flows with  Service documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-009'),
  ('130','SDR2-INT-010','SD-INT-010','139','integration','integration','support','Cross-Module Integration','CRM / Sales Cloud','Are interfaces and data flows with  CRM / Sales Cloud documented, reconciled, monitored, error-handled, and assigned to an owner?','tsg-sdr2-int-area-01','tsg-sdr2-int-target-010');

-- Everything in the old SD domain is replaced, including retired/custom questions.
-- Only the ten SD-specific old Integration questions are removed; the Integration
-- domain also contains unrelated question banks that MUST remain untouched.
CREATE TEMP TABLE tsg_old_sd_ids ON COMMIT DROP AS
SELECT q.id FROM public.question_bank q WHERE
  q.content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025'
  AND (q.content->>'domain'='sales-distribution'
    OR (q.content->>'domain'='integration' AND
         (q.id LIKE 'SD-INT-%' OR q.content->>'sourceRecordId' LIKE 'SD-INT-%')));
CREATE UNIQUE INDEX ON pg_temp.tsg_old_sd_ids(id);

DO $preflight$
BEGIN
 IF (SELECT count(*) FROM pg_temp.tsg_sd_refresh)<>130
   OR (SELECT count(*) FROM pg_temp.tsg_sd_refresh WHERE element_id='business-process')<>80
   OR (SELECT count(*) FROM pg_temp.tsg_sd_refresh WHERE element_id='master-data')<>40
   OR (SELECT count(*) FROM pg_temp.tsg_sd_refresh WHERE element_id='integration')<>10
   OR EXISTS (SELECT 1 FROM pg_temp.tsg_sd_refresh WHERE
      length(btrim(question_text))<20 OR length(question_text)>4000
      OR right(btrim(question_text),1)<>'?' OR
      length(group_name)>150 OR length(detail_name)>120) THEN
   RAISE EXCEPTION 'SD Sheet1 source verification failed; no records changed';
 END IF;

 -- Refuse unexpected deployment state; protect against replacing a partially
 -- imported / manually modified SD bank without explicit operator review.
 IF NOT EXISTS(SELECT 1 FROM public.question_bank WHERE content->>'importBatch'='tsg-sd-sheet1-refresh-20261025')
   AND ((SELECT count(*) FROM public.question_bank q JOIN pg_temp.tsg_old_sd_ids old USING(id)
         WHERE q.content->>'domain'='sales-distribution')<120
      OR (SELECT count(*) FROM public.question_bank q JOIN pg_temp.tsg_old_sd_ids old USING(id)
         WHERE q.id LIKE 'SD-INT-%')<10) THEN
    RAISE EXCEPTION 'Expected legacy SD bank is incomplete; inspect current data before permanent deletion';
 END IF;

 IF EXISTS(SELECT 1 FROM pg_temp.tsg_sd_refresh t JOIN public.question_bank q ON q.id=t.question_id
    WHERE q.content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025'
      OR q.content->>'sourceRecordId' IS DISTINCT FROM t.source_id
      OR q.content->>'domain' IS DISTINCT FROM t.domain_id
      OR q.content->>'domainElementId' IS DISTINCT FROM t.element_id
      OR q.content->>'question' IS DISTINCT FROM t.question_text) THEN
    RAISE EXCEPTION 'SD replacement question ID collision or source mismatch';
 END IF;

 -- Nothing that remains in the Question Bank may point conditionally to a
 -- permanently removed question (including inactive questions in other domains).
 IF EXISTS(SELECT 1 FROM public.question_bank dependent
     CROSS JOIN LATERAL jsonb_array_elements(CASE
       WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
         THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END) AS rule(item)
     JOIN pg_temp.tsg_old_sd_ids old ON old.id=rule.item->>'questionId'
     WHERE dependent.id NOT IN (SELECT id FROM pg_temp.tsg_old_sd_ids)) THEN
   RAISE EXCEPTION 'Another question depends on an old SD question; resolve the dependency first';
 END IF;

 -- Do not delete taxonomy rows still used by a surviving question, including
 -- legacy admin-created questions stored under an unrelated domain.
 IF EXISTS(SELECT 1 FROM public.question_bank q WHERE q.id NOT IN (SELECT id FROM pg_temp.tsg_old_sd_ids)
   AND (q.content->>'processCategoryId' LIKE 'tsg-sd-%'
     OR q.content->>'subprocessId' LIKE 'tsg-sd-%'
     OR q.content->>'dataObjectId' LIKE 'tsg-sd-%'
     OR q.content->>'processCategoryId' LIKE 'tsg-int-sd-%'
     OR q.content->>'subprocessId' LIKE 'tsg-int-sd-%')) THEN
   RAISE EXCEPTION 'Old SD taxonomy is still referenced by a surviving question';
 END IF;
END $preflight$;

-- New isolated process taxonomy; do not mutate reusable process types.
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT DISTINCT ON (category_id) category_id,process_type_id,NULL,group_name,
 CASE element_id WHEN 'business-process' THEN 'Sales and Distribution business process'
 WHEN 'master-data' THEN 'Sales and Distribution master data'
 ELSE 'Sales and Distribution cross-module integration' END,
 'Review process ownership, evidence, controls and improvement opportunities.'
FROM pg_temp.tsg_sd_refresh ORDER BY category_id,ordinal
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT detail_id,process_type_id,category_id,detail_name,
 'Sales and Distribution assessment activity',
 'Review process ownership, evidence, controls and improvement opportunities.'
FROM pg_temp.tsg_sd_refresh WHERE element_id<>'master-data'
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.master_data_objects(id,domain_id,category_id,name,description)
SELECT detail_id,domain_id,category_id,detail_name,
 'Sales and Distribution master data ownership and quality controls'
FROM pg_temp.tsg_sd_refresh WHERE element_id='master-data'
ON CONFLICT(id) DO NOTHING;

DO $catalog_check$
BEGIN
 IF EXISTS (SELECT 1 FROM pg_temp.tsg_sd_refresh t
   LEFT JOIN public.process_catalog c ON c.id=t.category_id
   WHERE c.id IS NULL OR c.name IS DISTINCT FROM t.group_name
     OR c.type_id IS DISTINCT FROM t.process_type_id OR c.parent_id IS NOT NULL)
 OR EXISTS (SELECT 1 FROM pg_temp.tsg_sd_refresh t
   LEFT JOIN public.process_catalog p ON p.id=t.detail_id
   WHERE t.element_id<>'master-data' AND
     (p.id IS NULL OR p.name IS DISTINCT FROM t.detail_name OR p.parent_id IS DISTINCT FROM t.category_id))
 OR EXISTS (SELECT 1 FROM pg_temp.tsg_sd_refresh t
   LEFT JOIN public.master_data_objects o ON o.id=t.detail_id
   WHERE t.element_id='master-data' AND (o.id IS NULL
     OR o.name IS DISTINCT FROM t.detail_name OR o.domain_id IS DISTINCT FROM t.domain_id
     OR o.category_id IS DISTINCT FROM t.category_id)) THEN
    RAISE EXCEPTION 'New SD catalog ID collision or unexpected existing taxonomy';
 END IF;
END $catalog_check$;

-- Detailed assessments get all questions. Legacy Quick SD assessments get
-- eight representative Business Process questions to avoid an empty Quick scope.
WITH start_position AS (SELECT coalesce(max(position),-1)+1 AS first_pos FROM public.question_bank)
INSERT INTO public.question_bank(id,content,position,active)
SELECT t.question_id, jsonb_build_object(
 'id',t.question_id,'domain',t.domain_id,'subcategory',t.group_name,
 'question',t.question_text,
 'description',CASE WHEN t.element_id='master-data' THEN
   'Evaluate data ownership, quality, validation, and controlled changes.'
   WHEN t.element_id='integration' THEN
   'Evaluate cross-functional interfaces, reconciliations, and controls.'
   ELSE 'Evaluate process execution, controls, evidence, and performance.' END,
 'responseType','maturity','weight',1,'quickAssessment',
   t.element_id='business-process' AND t.source_id IN
   ('SD-001','SD-011','SD-021','SD-031','SD-041','SD-051','SD-061','SD-071'),
 'detailedAssessment',true,'required',true,'allowComments',true,
 'notApplicableAllowed',true,'scoringRule','standard',
 'processTypeId',t.process_type_id,
 'processCategoryId',t.category_id,'processCategoryName',t.group_name,
 'domainElementId',t.element_id,
 'domainElementName',CASE t.element_id WHEN 'business-process' THEN 'Business Process'
   WHEN 'master-data' THEN 'Master Data' ELSE 'Integration' END,
 'classificationNeedsReview',true,'importBatch','tsg-sd-sheet1-refresh-20261025',
 'sourceWorkbook','TSG SD Assessment_Workbook.xlsx','sourceSheet','Sheet1',
 'sourceRecordId',t.source_id,'sourceRow',t.source_row,
 'sourceQuestionOrigin','verbatim from workbook Sheet1'
 ) || CASE WHEN t.element_id='master-data' THEN
   jsonb_build_object('dataObjectId',t.detail_id,'dataObjectName',t.detail_name)
 ELSE jsonb_build_object('subprocessId',t.detail_id,'subprocessName',t.detail_name) END,
 (SELECT first_pos FROM start_position)+t.ordinal-1,true
FROM pg_temp.tsg_sd_refresh t ORDER BY t.ordinal
ON CONFLICT(id) DO NOTHING;

DO $verify_import$
BEGIN
 IF (SELECT count(*) FROM public.question_bank WHERE content->>'importBatch'='tsg-sd-sheet1-refresh-20261025')<>130
 OR EXISTS(SELECT 1 FROM pg_temp.tsg_sd_refresh t JOIN public.question_bank q ON q.id=t.question_id
   WHERE q.content->>'question' IS DISTINCT FROM t.question_text
     OR q.content->>'sourceRecordId' IS DISTINCT FROM t.source_id
     OR q.content->>'domainElementId' IS DISTINCT FROM t.element_id
     OR q.content->>'domain' IS DISTINCT FROM t.domain_id) THEN
   RAISE EXCEPTION 'New SD import failed verification; old bank was not deleted';
 END IF;
END $verify_import$;

-- Deliberate PERMANENT removal from the current question catalog.
-- Submitted AND draft assessment JSON snapshots are frozen and remain intact.
DELETE FROM public.question_bank q USING pg_temp.tsg_old_sd_ids old WHERE q.id=old.id;

-- Only the old import's SD-specific taxonomy IDs are removed; shared
-- process_types, other Integration questions and other domains are preserved.
DELETE FROM public.master_data_objects WHERE id LIKE 'tsg-sd-md-object-%';
DELETE FROM public.process_catalog WHERE id LIKE 'tsg-sd-bp-activity-%'
    OR id LIKE 'tsg-int-sd-target-%';
DELETE FROM public.process_catalog WHERE id LIKE 'tsg-sd-bp-area-%'
    OR id LIKE 'tsg-sd-md-area-%' OR id='tsg-int-sd-cross-module';

DO $final_check$
BEGIN
 IF EXISTS(SELECT 1 FROM public.question_bank WHERE content->>'domain'='sales-distribution'
        AND content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025')
    OR EXISTS(SELECT 1 FROM public.question_bank WHERE content->>'domain'='integration'
      AND content->>'importBatch' IS DISTINCT FROM 'tsg-sd-sheet1-refresh-20261025'
      AND (id LIKE 'SD-INT-%' OR content->>'sourceRecordId' LIKE 'SD-INT-%'))
    OR (SELECT count(*) FROM public.question_bank WHERE content->>'importBatch'='tsg-sd-sheet1-refresh-20261025')<>130 THEN
     RAISE EXCEPTION 'SD replacement incomplete; whole transaction rolled back';
 END IF;
END $final_check$;
COMMIT;
