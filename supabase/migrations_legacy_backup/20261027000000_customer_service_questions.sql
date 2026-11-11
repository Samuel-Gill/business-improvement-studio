-- TSG Customer Service questions: 72 Business Process + 80 Master Data + 10 Integration = 162.
-- Source: user-provided Customer Service Content.eml, verbatim questions and original 152 source IDs.
-- The original 10 Integration records have no IDs; IDs CS-INT-001..010 are assigned explicitly.
-- All older Question Bank, assessment snapshots, profiles, reports and notifications are untouched.
-- Run AFTER 20261026000000_collective_sales_mm_integration.sql.
BEGIN;

DO $requirements$
BEGIN
 IF to_regclass('public.question_bank') IS NULL OR to_regclass('public.master_data_objects') IS NULL
   OR to_regclass('public.process_catalog') IS NULL THEN
  RAISE EXCEPTION 'Question Bank and Data Object prerequisites are missing';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id='integration' AND active)
    OR NOT EXISTS(SELECT 1 FROM public.question_classification_options
      WHERE kind='domain_element' AND id='integration' AND label='Integration') THEN
  RAISE EXCEPTION 'Apply the collective Sales/MM/Integration migration before importing Customer Service';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.process_types WHERE id='operational') OR
    NOT EXISTS(SELECT 1 FROM public.process_types WHERE id='support') THEN
  RAISE EXCEPTION 'Expected operational and support process types';
 END IF;
END;
$requirements$;

-- New independently assignable domain. Keep pre-existing definitions, reject conflicting records.
INSERT INTO public.assessment_domains(id,label,description,position,active)
VALUES('customer-service','Customer Service',
 'Service requests, scheduling, field operations, contracts, warranty, spare parts and service data.',13,true)
ON CONFLICT(id) DO NOTHING;
DO $domain$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.assessment_domains
      WHERE id='customer-service' AND label='Customer Service' AND active) THEN
  RAISE EXCEPTION 'Customer Service domain ID already exists with a different label or is archived';
 END IF;
END;
$domain$;

CREATE TEMP TABLE tsg_customer_service_questions (
 question_id text PRIMARY KEY,
 domain_id text NOT NULL,
 element_id text NOT NULL,
 category_id text NOT NULL,
 category_name text NOT NULL,
 detail_id text,
 detail_name text,
 question_text text NOT NULL,
 source_filename text NOT NULL,
 source_record_id text NOT NULL,
 source_description text NOT NULL,
 detail_kind text NOT NULL CHECK(detail_kind IN ('category','subprocess','master-data'))
) ON COMMIT DROP;
INSERT INTO pg_temp.tsg_customer_service_questions VALUES
  ('CS-P-01.1', 'customer-service', 'business-process', 'tsg-cs-bp-001', 'Customer Service Request Management', NULL, NULL, 'Are service requests captured through a consistent intake process?', 'Customer Service Content.eml', 'CS-P-01.1', '', 'category'),
  ('CS-P-01.2', 'customer-service', 'business-process', 'tsg-cs-bp-001', 'Customer Service Request Management', NULL, NULL, 'Are ownership, priority and response targets documented?', 'Customer Service Content.eml', 'CS-P-01.2', '', 'category'),
  ('CS-P-02.1', 'customer-service', 'business-process', 'tsg-cs-bp-002', 'Service Notification Processing', NULL, NULL, 'Are notifications consistently classified with defect, cause and activity codes?', 'Customer Service Content.eml', 'CS-P-02.1', '', 'category'),
  ('CS-P-02.2', 'customer-service', 'business-process', 'tsg-cs-bp-002', 'Service Notification Processing', NULL, NULL, 'Are notifications linked to orders and closed with resolution evidence?', 'Customer Service Content.eml', 'CS-P-02.2', '', 'category'),
  ('CS-P-03.1', 'customer-service', 'business-process', 'tsg-cs-bp-003', 'Service Order Processing', NULL, NULL, 'Are service orders created, approved, released and completed consistently?', 'Customer Service Content.eml', 'CS-P-03.1', '', 'category'),
  ('CS-P-03.2', 'customer-service', 'business-process', 'tsg-cs-bp-003', 'Service Order Processing', NULL, NULL, 'Are actual labor, parts and costs confirmed before closure?', 'Customer Service Content.eml', 'CS-P-03.2', '', 'category'),
  ('CS-P-04.1', 'customer-service', 'business-process', 'tsg-cs-bp-004', 'Service Contract Management', NULL, NULL, 'Are contract coverage, dates, pricing and entitlements maintained accurately?', 'Customer Service Content.eml', 'CS-P-04.1', '', 'category'),
  ('CS-P-04.2', 'customer-service', 'business-process', 'tsg-cs-bp-004', 'Service Contract Management', NULL, NULL, 'Are contract amendments and exceptions approved and traceable?', 'Customer Service Content.eml', 'CS-P-04.2', '', 'category'),
  ('CS-P-05.1', 'customer-service', 'business-process', 'tsg-cs-bp-005', 'Service Quotation Management', NULL, NULL, 'Are service estimates standardized for labor, parts and travel?', 'Customer Service Content.eml', 'CS-P-05.1', '', 'category'),
  ('CS-P-05.2', 'customer-service', 'business-process', 'tsg-cs-bp-005', 'Service Quotation Management', NULL, NULL, 'Are quotations approved and converted to orders with traceability?', 'Customer Service Content.eml', 'CS-P-05.2', '', 'category'),
  ('CS-P-06.1', 'customer-service', 'business-process', 'tsg-cs-bp-006', 'Service Agreement Management', NULL, NULL, 'Are agreement terms and responsibilities clearly documented?', 'Customer Service Content.eml', 'CS-P-06.1', '', 'category'),
  ('CS-P-06.2', 'customer-service', 'business-process', 'tsg-cs-bp-006', 'Service Agreement Management', NULL, NULL, 'Are obligations enforced in service execution?', 'Customer Service Content.eml', 'CS-P-06.2', '', 'category'),
  ('CS-P-07.1', 'customer-service', 'business-process', 'tsg-cs-bp-007', 'SLA Management', NULL, NULL, 'Are response and resolution SLAs defined for customer segments?', 'Customer Service Content.eml', 'CS-P-07.1', '', 'category'),
  ('CS-P-07.2', 'customer-service', 'business-process', 'tsg-cs-bp-007', 'SLA Management', NULL, NULL, 'Are breaches monitored, escalated and reported?', 'Customer Service Content.eml', 'CS-P-07.2', '', 'category'),
  ('CS-P-08.1', 'customer-service', 'business-process', 'tsg-cs-bp-008', 'Service Scheduling and Dispatching', NULL, NULL, 'Are technician assignments based on skills, capacity and location?', 'Customer Service Content.eml', 'CS-P-08.1', '', 'category'),
  ('CS-P-08.2', 'customer-service', 'business-process', 'tsg-cs-bp-008', 'Service Scheduling and Dispatching', NULL, NULL, 'Are schedule changes and missed appointments tracked?', 'Customer Service Content.eml', 'CS-P-08.2', '', 'category'),
  ('CS-P-09.1', 'customer-service', 'business-process', 'tsg-cs-bp-009', 'Field Service Management', NULL, NULL, 'Are field work instructions and job details available to technicians?', 'Customer Service Content.eml', 'CS-P-09.1', '', 'category'),
  ('CS-P-09.2', 'customer-service', 'business-process', 'tsg-cs-bp-009', 'Field Service Management', NULL, NULL, 'Are visit outcomes, time and customer sign-off captured?', 'Customer Service Content.eml', 'CS-P-09.2', '', 'category'),
  ('CS-P-10.1', 'customer-service', 'business-process', 'tsg-cs-bp-010', 'Preventive Maintenance Services', NULL, NULL, 'Are maintenance plans scheduled based on agreed intervals or usage?', 'Customer Service Content.eml', 'CS-P-10.1', '', 'category'),
  ('CS-P-10.2', 'customer-service', 'business-process', 'tsg-cs-bp-010', 'Preventive Maintenance Services', NULL, NULL, 'Is preventive maintenance compliance measured?', 'Customer Service Content.eml', 'CS-P-10.2', '', 'category'),
  ('CS-P-11.1', 'customer-service', 'business-process', 'tsg-cs-bp-011', 'Corrective Maintenance Services', NULL, NULL, 'Are failures prioritized and diagnosed using standard procedures?', 'Customer Service Content.eml', 'CS-P-11.1', '', 'category'),
  ('CS-P-11.2', 'customer-service', 'business-process', 'tsg-cs-bp-011', 'Corrective Maintenance Services', NULL, NULL, 'Are root causes and repeat failures analyzed?', 'Customer Service Content.eml', 'CS-P-11.2', '', 'category'),
  ('CS-P-12.1', 'customer-service', 'business-process', 'tsg-cs-bp-012', 'Equipment Repair Processing', NULL, NULL, 'Are repair intake, diagnosis, execution and return controlled?', 'Customer Service Content.eml', 'CS-P-12.1', '', 'category'),
  ('CS-P-12.2', 'customer-service', 'business-process', 'tsg-cs-bp-012', 'Equipment Repair Processing', NULL, NULL, 'Are repair costs and turnaround time measured?', 'Customer Service Content.eml', 'CS-P-12.2', '', 'category'),
  ('CS-P-13.1', 'customer-service', 'business-process', 'tsg-cs-bp-013', 'In-House Repair Management', NULL, NULL, 'Are customer assets tracked through receipt, repair and shipment?', 'Customer Service Content.eml', 'CS-P-13.1', '', 'category'),
  ('CS-P-13.2', 'customer-service', 'business-process', 'tsg-cs-bp-013', 'In-House Repair Management', NULL, NULL, 'Are custody, approvals and return logistics documented?', 'Customer Service Content.eml', 'CS-P-13.2', '', 'category'),
  ('CS-P-14.1', 'customer-service', 'business-process', 'tsg-cs-bp-014', 'Warranty Management', NULL, NULL, 'Is warranty eligibility validated before service work?', 'Customer Service Content.eml', 'CS-P-14.1', '', 'category'),
  ('CS-P-14.2', 'customer-service', 'business-process', 'tsg-cs-bp-014', 'Warranty Management', NULL, NULL, 'Are warranty costs and claims tracked separately?', 'Customer Service Content.eml', 'CS-P-14.2', '', 'category'),
  ('CS-P-15.1', 'customer-service', 'business-process', 'tsg-cs-bp-015', 'Spare Parts Management', NULL, NULL, 'Are parts reserved and issued against service orders accurately?', 'Customer Service Content.eml', 'CS-P-15.1', '', 'category'),
  ('CS-P-15.2', 'customer-service', 'business-process', 'tsg-cs-bp-015', 'Spare Parts Management', NULL, NULL, 'Are shortages, obsolete inventory and consumption monitored?', 'Customer Service Content.eml', 'CS-P-15.2', '', 'category'),
  ('CS-P-16.1', 'customer-service', 'business-process', 'tsg-cs-bp-016', 'Service Parts Delivery Processing', NULL, NULL, 'Are picking, packing and delivery confirmations controlled?', 'Customer Service Content.eml', 'CS-P-16.1', '', 'category'),
  ('CS-P-16.2', 'customer-service', 'business-process', 'tsg-cs-bp-016', 'Service Parts Delivery Processing', NULL, NULL, 'Are shipped parts traceable to service demand?', 'Customer Service Content.eml', 'CS-P-16.2', '', 'category'),
  ('CS-P-17.1', 'customer-service', 'business-process', 'tsg-cs-bp-017', 'Customer Returns Processing', NULL, NULL, 'Are return authorizations and inspection dispositions standardized?', 'Customer Service Content.eml', 'CS-P-17.1', '', 'category'),
  ('CS-P-17.2', 'customer-service', 'business-process', 'tsg-cs-bp-017', 'Customer Returns Processing', NULL, NULL, 'Are credits and replacements reconciled to returns?', 'Customer Service Content.eml', 'CS-P-17.2', '', 'category'),
  ('CS-P-18.1', 'customer-service', 'business-process', 'tsg-cs-bp-018', 'Equipment Installation and Commissioning', NULL, NULL, 'Are installation checklists and acceptance tests standardized?', 'Customer Service Content.eml', 'CS-P-18.1', '', 'category'),
  ('CS-P-18.2', 'customer-service', 'business-process', 'tsg-cs-bp-018', 'Equipment Installation and Commissioning', NULL, NULL, 'Are equipment records updated at commissioning?', 'Customer Service Content.eml', 'CS-P-18.2', '', 'category'),
  ('CS-P-19.1', 'customer-service', 'business-process', 'tsg-cs-bp-019', 'Equipment Deinstallation', NULL, NULL, 'Are removal, transfer and retirement approvals documented?', 'Customer Service Content.eml', 'CS-P-19.1', '', 'category'),
  ('CS-P-19.2', 'customer-service', 'business-process', 'tsg-cs-bp-019', 'Equipment Deinstallation', NULL, NULL, 'Are technical records and inventory updated promptly?', 'Customer Service Content.eml', 'CS-P-19.2', '', 'category'),
  ('CS-P-20.1', 'customer-service', 'business-process', 'tsg-cs-bp-020', 'Service Resource Planning', NULL, NULL, 'Are technician capacity, skills and tools planned against demand?', 'Customer Service Content.eml', 'CS-P-20.1', '', 'category'),
  ('CS-P-20.2', 'customer-service', 'business-process', 'tsg-cs-bp-020', 'Service Resource Planning', NULL, NULL, 'Are utilization and staffing gaps reviewed?', 'Customer Service Content.eml', 'CS-P-20.2', '', 'category'),
  ('CS-P-21.1', 'customer-service', 'business-process', 'tsg-cs-bp-021', 'Service Order Cost Planning', NULL, NULL, 'Are planned labor, parts and external costs estimated before release?', 'Customer Service Content.eml', 'CS-P-21.1', '', 'category'),
  ('CS-P-21.2', 'customer-service', 'business-process', 'tsg-cs-bp-021', 'Service Order Cost Planning', NULL, NULL, 'Are variances between plan and actual reviewed?', 'Customer Service Content.eml', 'CS-P-21.2', '', 'category'),
  ('CS-P-22.1', 'customer-service', 'business-process', 'tsg-cs-bp-022', 'Service Order Confirmation', NULL, NULL, 'Are time, activities and materials confirmed promptly?', 'Customer Service Content.eml', 'CS-P-22.1', '', 'category'),
  ('CS-P-22.2', 'customer-service', 'business-process', 'tsg-cs-bp-022', 'Service Order Confirmation', NULL, NULL, 'Are confirmations validated for completeness and accuracy?', 'Customer Service Content.eml', 'CS-P-22.2', '', 'category'),
  ('CS-P-23.1', 'customer-service', 'business-process', 'tsg-cs-bp-023', 'External Service Procurement', NULL, NULL, 'Are subcontractor purchases authorized and tied to service orders?', 'Customer Service Content.eml', 'CS-P-23.1', '', 'category'),
  ('CS-P-23.2', 'customer-service', 'business-process', 'tsg-cs-bp-023', 'External Service Procurement', NULL, NULL, 'Are vendor service receipts and invoices verified?', 'Customer Service Content.eml', 'CS-P-23.2', '', 'category'),
  ('CS-P-24.1', 'customer-service', 'business-process', 'tsg-cs-bp-024', 'Service Billing and Invoicing', NULL, NULL, 'Are billable items captured completely and invoiced promptly?', 'Customer Service Content.eml', 'CS-P-24.1', '', 'category'),
  ('CS-P-24.2', 'customer-service', 'business-process', 'tsg-cs-bp-024', 'Service Billing and Invoicing', NULL, NULL, 'Are pricing, tax and contract terms validated before billing?', 'Customer Service Content.eml', 'CS-P-24.2', '', 'category'),
  ('CS-P-25.1', 'customer-service', 'business-process', 'tsg-cs-bp-025', 'Service Order Settlement', NULL, NULL, 'Are settlement receivers and rules appropriate and complete?', 'Customer Service Content.eml', 'CS-P-25.1', '', 'category'),
  ('CS-P-25.2', 'customer-service', 'business-process', 'tsg-cs-bp-025', 'Service Order Settlement', NULL, NULL, 'Are unsettled orders and posting exceptions monitored?', 'Customer Service Content.eml', 'CS-P-25.2', '', 'category'),
  ('CS-P-26.1', 'customer-service', 'business-process', 'tsg-cs-bp-026', 'Service Credit and Debit Processing', NULL, NULL, 'Are credits and additional charges supported by approvals?', 'Customer Service Content.eml', 'CS-P-26.1', '', 'category'),
  ('CS-P-26.2', 'customer-service', 'business-process', 'tsg-cs-bp-026', 'Service Credit and Debit Processing', NULL, NULL, 'Are adjustment causes analyzed to prevent recurrence?', 'Customer Service Content.eml', 'CS-P-26.2', '', 'category'),
  ('CS-P-27.1', 'customer-service', 'business-process', 'tsg-cs-bp-027', 'Service Complaint Management', NULL, NULL, 'Are complaints logged, categorized and resolved within targets?', 'Customer Service Content.eml', 'CS-P-27.1', '', 'category'),
  ('CS-P-27.2', 'customer-service', 'business-process', 'tsg-cs-bp-027', 'Service Complaint Management', NULL, NULL, 'Are trends used to improve service processes?', 'Customer Service Content.eml', 'CS-P-27.2', '', 'category'),
  ('CS-P-28.1', 'customer-service', 'business-process', 'tsg-cs-bp-028', 'Service Escalation Management', NULL, NULL, 'Are escalation triggers, owners and paths documented?', 'Customer Service Content.eml', 'CS-P-28.1', '', 'category'),
  ('CS-P-28.2', 'customer-service', 'business-process', 'tsg-cs-bp-028', 'Service Escalation Management', NULL, NULL, 'Are overdue escalations visible to management?', 'Customer Service Content.eml', 'CS-P-28.2', '', 'category'),
  ('CS-P-29.1', 'customer-service', 'business-process', 'tsg-cs-bp-029', 'Service Contract Renewal', NULL, NULL, 'Are upcoming expirations proactively identified?', 'Customer Service Content.eml', 'CS-P-29.1', '', 'category'),
  ('CS-P-29.2', 'customer-service', 'business-process', 'tsg-cs-bp-029', 'Service Contract Renewal', NULL, NULL, 'Are renewals and lost contracts tracked with reasons?', 'Customer Service Content.eml', 'CS-P-29.2', '', 'category'),
  ('CS-P-30.1', 'customer-service', 'business-process', 'tsg-cs-bp-030', 'Service History Management', NULL, NULL, 'Is service history complete and accessible by equipment/customer?', 'Customer Service Content.eml', 'CS-P-30.1', '', 'category'),
  ('CS-P-30.2', 'customer-service', 'business-process', 'tsg-cs-bp-030', 'Service History Management', NULL, NULL, 'Is history used in troubleshooting and planning?', 'Customer Service Content.eml', 'CS-P-30.2', '', 'category'),
  ('CS-P-31.1', 'customer-service', 'business-process', 'tsg-cs-bp-031', 'Technical Object Management', NULL, NULL, 'Are equipment and functional location structures accurate?', 'Customer Service Content.eml', 'CS-P-31.1', '', 'category'),
  ('CS-P-31.2', 'customer-service', 'business-process', 'tsg-cs-bp-031', 'Technical Object Management', NULL, NULL, 'Are technical object changes governed and audited?', 'Customer Service Content.eml', 'CS-P-31.2', '', 'category'),
  ('CS-P-32.1', 'customer-service', 'business-process', 'tsg-cs-bp-032', 'Service Quality Management', NULL, NULL, 'Are repeat visits, first-time fixes and defects monitored?', 'Customer Service Content.eml', 'CS-P-32.1', '', 'category'),
  ('CS-P-32.2', 'customer-service', 'business-process', 'tsg-cs-bp-032', 'Service Quality Management', NULL, NULL, 'Are corrective actions assigned and verified?', 'Customer Service Content.eml', 'CS-P-32.2', '', 'category'),
  ('CS-P-33.1', 'customer-service', 'business-process', 'tsg-cs-bp-033', 'Service Performance Reporting', NULL, NULL, 'Are core service KPIs defined with consistent calculation logic?', 'Customer Service Content.eml', 'CS-P-33.1', '', 'category'),
  ('CS-P-33.2', 'customer-service', 'business-process', 'tsg-cs-bp-033', 'Service Performance Reporting', NULL, NULL, 'Are dashboards reviewed and actions documented?', 'Customer Service Content.eml', 'CS-P-33.2', '', 'category'),
  ('CS-P-34.1', 'customer-service', 'business-process', 'tsg-cs-bp-034', 'Service Financial Management', NULL, NULL, 'Are service revenue, direct costs and margins measured?', 'Customer Service Content.eml', 'CS-P-34.1', '', 'category'),
  ('CS-P-34.2', 'customer-service', 'business-process', 'tsg-cs-bp-034', 'Service Financial Management', NULL, NULL, 'Are contract and customer profitability reviewed?', 'Customer Service Content.eml', 'CS-P-34.2', '', 'category'),
  ('CS-P-35.1', 'customer-service', 'business-process', 'tsg-cs-bp-035', 'Service Order Closure', NULL, NULL, 'Are technical and financial closure checklists enforced?', 'Customer Service Content.eml', 'CS-P-35.1', '', 'category'),
  ('CS-P-35.2', 'customer-service', 'business-process', 'tsg-cs-bp-035', 'Service Order Closure', NULL, NULL, 'Are unresolved costs, notifications and billing blocked from premature closure?', 'Customer Service Content.eml', 'CS-P-35.2', '', 'category'),
  ('CS-P-36.1', 'customer-service', 'business-process', 'tsg-cs-bp-036', 'Service Data Governance', NULL, NULL, 'Are service data owners, standards and quality controls defined?', 'Customer Service Content.eml', 'CS-P-36.1', '', 'category'),
  ('CS-P-36.2', 'customer-service', 'business-process', 'tsg-cs-bp-036', 'Service Data Governance', NULL, NULL, 'Are duplicates and missing data routinely corrected?', 'Customer Service Content.eml', 'CS-P-36.2', '', 'category'),
  ('CS-M-01.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-001', 'Customer / Business Partner', 'Are customer/business partner records unique, accurate and complete?', 'Customer Service Content.eml', 'CS-M-01.1', '', 'master-data'),
  ('CS-M-01.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-001', 'Customer / Business Partner', 'Are creation and change approvals controlled?', 'Customer Service Content.eml', 'CS-M-01.2', '', 'master-data'),
  ('CS-M-02.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-002', 'Customer Contact Persons', 'Are contacts, roles and communication details current?', 'Customer Service Content.eml', 'CS-M-02.1', '', 'master-data'),
  ('CS-M-02.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-002', 'Customer Contact Persons', 'Are obsolete contacts deactivated promptly?', 'Customer Service Content.eml', 'CS-M-02.2', '', 'master-data'),
  ('CS-M-03.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-003', 'Customer Equipment Master', 'Are installed equipment records complete and linked to owners?', 'Customer Service Content.eml', 'CS-M-03.1', '', 'master-data'),
  ('CS-M-03.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-003', 'Customer Equipment Master', 'Are technical attributes and lifecycle statuses accurate?', 'Customer Service Content.eml', 'CS-M-03.2', '', 'master-data'),
  ('CS-M-04.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-004', 'Equipment Serial Numbers', 'Are serial numbers unique and consistently captured?', 'Customer Service Content.eml', 'CS-M-04.1', '', 'master-data'),
  ('CS-M-04.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-004', 'Equipment Serial Numbers', 'Are serialized movements traceable?', 'Customer Service Content.eml', 'CS-M-04.2', '', 'master-data'),
  ('CS-M-05.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-005', 'Functional Locations', 'Are location hierarchies standardized and current?', 'Customer Service Content.eml', 'CS-M-05.1', '', 'master-data'),
  ('CS-M-05.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-005', 'Functional Locations', 'Are equipment assignments validated?', 'Customer Service Content.eml', 'CS-M-05.2', '', 'master-data'),
  ('CS-M-06.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-006', 'Installed Base', 'Are installed base structures maintained for covered customers?', 'Customer Service Content.eml', 'CS-M-06.1', '', 'master-data'),
  ('CS-M-06.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-006', 'Installed Base', 'Are component changes and replacements reflected?', 'Customer Service Content.eml', 'CS-M-06.2', '', 'master-data'),
  ('CS-M-07.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-007', 'Material Master', 'Are service materials coded consistently with appropriate views?', 'Customer Service Content.eml', 'CS-M-07.1', '', 'master-data'),
  ('CS-M-07.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-007', 'Material Master', 'Are obsolete and duplicate parts governed?', 'Customer Service Content.eml', 'CS-M-07.2', '', 'master-data'),
  ('CS-M-08.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-008', 'Service Material Master', 'Are service materials configured for relevant billing/process flows?', 'Customer Service Content.eml', 'CS-M-08.1', '', 'master-data'),
  ('CS-M-08.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-008', 'Service Material Master', 'Are descriptions and pricing-relevant attributes correct?', 'Customer Service Content.eml', 'CS-M-08.2', '', 'master-data'),
  ('CS-M-09.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-009', 'Service Product Master', 'Are service products clearly defined for applicable S/4HANA processes?', 'Customer Service Content.eml', 'CS-M-09.1', '', 'master-data'),
  ('CS-M-09.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-009', 'Service Product Master', 'Are entitlements and pricing mappings validated?', 'Customer Service Content.eml', 'CS-M-09.2', '', 'master-data'),
  ('CS-M-10.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-010', 'Service Bill of Materials', 'Are service component lists accurate and version controlled?', 'Customer Service Content.eml', 'CS-M-10.1', '', 'master-data'),
  ('CS-M-10.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-010', 'Service Bill of Materials', 'Are BOM changes approved and reflected in planning?', 'Customer Service Content.eml', 'CS-M-10.2', '', 'master-data'),
  ('CS-M-11.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-011', 'Equipment BOM', 'Are equipment-specific BOMs complete and current?', 'Customer Service Content.eml', 'CS-M-11.1', '', 'master-data'),
  ('CS-M-11.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-011', 'Equipment BOM', 'Are substitutions and component changes controlled?', 'Customer Service Content.eml', 'CS-M-11.2', '', 'master-data'),
  ('CS-M-12.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-012', 'Service Task Lists', 'Are standard operations, time and material needs maintained?', 'Customer Service Content.eml', 'CS-M-12.1', '', 'master-data'),
  ('CS-M-12.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-012', 'Service Task Lists', 'Are task lists periodically reviewed for accuracy?', 'Customer Service Content.eml', 'CS-M-12.2', '', 'master-data'),
  ('CS-M-13.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-013', 'Maintenance Plans', 'Are intervals, scheduling parameters and calls accurate?', 'Customer Service Content.eml', 'CS-M-13.1', '', 'master-data'),
  ('CS-M-13.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-013', 'Maintenance Plans', 'Are inactive and duplicate plans reviewed?', 'Customer Service Content.eml', 'CS-M-13.2', '', 'master-data'),
  ('CS-M-14.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-014', 'Maintenance Items', 'Are relevant technical objects assigned to maintenance items?', 'Customer Service Content.eml', 'CS-M-14.1', '', 'master-data'),
  ('CS-M-14.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-014', 'Maintenance Items', 'Are item scopes and cycles consistent with contracts?', 'Customer Service Content.eml', 'CS-M-14.2', '', 'master-data'),
  ('CS-M-15.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-015', 'Work Centers', 'Are capacities, calendars and organizational assignments accurate?', 'Customer Service Content.eml', 'CS-M-15.1', '', 'master-data'),
  ('CS-M-15.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-015', 'Work Centers', 'Are inactive work centers retired?', 'Customer Service Content.eml', 'CS-M-15.2', '', 'master-data'),
  ('CS-M-16.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-016', 'Technician / Personnel Data', 'Are skills, roles and availability accurate in the source system?', 'Customer Service Content.eml', 'CS-M-16.1', '', 'master-data'),
  ('CS-M-16.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-016', 'Technician / Personnel Data', 'Are access and assignments updated for staffing changes?', 'Customer Service Content.eml', 'CS-M-16.2', '', 'master-data'),
  ('CS-M-17.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-017', 'Service Contract Records', 'Are coverage periods, partners and conditions accurate?', 'Customer Service Content.eml', 'CS-M-17.1', '', 'master-data'),
  ('CS-M-17.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-017', 'Service Contract Records', 'Are contract renewals and cancellations reconciled?', 'Customer Service Content.eml', 'CS-M-17.2', '', 'master-data'),
  ('CS-M-18.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-018', 'Service Contract Item Data', 'Are covered services, assets and quantities accurate?', 'Customer Service Content.eml', 'CS-M-18.1', '', 'master-data'),
  ('CS-M-18.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-018', 'Service Contract Item Data', 'Are entitlement changes traceable?', 'Customer Service Content.eml', 'CS-M-18.2', '', 'master-data'),
  ('CS-M-19.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-019', 'Warranty Master Data', 'Are warranty start dates, duration and terms correct?', 'Customer Service Content.eml', 'CS-M-19.1', '', 'master-data'),
  ('CS-M-19.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-019', 'Warranty Master Data', 'Are warranty exceptions reviewed?', 'Customer Service Content.eml', 'CS-M-19.2', '', 'master-data'),
  ('CS-M-20.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-020', 'Service Pricing Conditions', 'Are standard rates, discounts and surcharges current?', 'Customer Service Content.eml', 'CS-M-20.1', '', 'master-data'),
  ('CS-M-20.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-020', 'Service Pricing Conditions', 'Are pricing changes approved and tested?', 'Customer Service Content.eml', 'CS-M-20.2', '', 'master-data'),
  ('CS-M-21.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-021', 'Customer-Specific Pricing', 'Are negotiated customer rates accurately maintained?', 'Customer Service Content.eml', 'CS-M-21.1', '', 'master-data'),
  ('CS-M-21.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-021', 'Customer-Specific Pricing', 'Are expired or conflicting conditions reviewed?', 'Customer Service Content.eml', 'CS-M-21.2', '', 'master-data'),
  ('CS-M-22.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-022', 'Service Notification Catalogs', 'Are problem, damage, cause and action codes standardized?', 'Customer Service Content.eml', 'CS-M-22.1', '', 'master-data'),
  ('CS-M-22.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-022', 'Service Notification Catalogs', 'Are catalog values governed to prevent duplicates?', 'Customer Service Content.eml', 'CS-M-22.2', '', 'master-data'),
  ('CS-M-23.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-023', 'Service Order Types', 'Are order types designed for distinct service scenarios?', 'Customer Service Content.eml', 'CS-M-23.1', '', 'master-data'),
  ('CS-M-23.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-023', 'Service Order Types', 'Are configuration changes controlled and tested?', 'Customer Service Content.eml', 'CS-M-23.2', '', 'master-data'),
  ('CS-M-24.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-024', 'Service Notification Types', 'Are notification types aligned to business needs?', 'Customer Service Content.eml', 'CS-M-24.1', '', 'master-data'),
  ('CS-M-24.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-024', 'Service Notification Types', 'Are mandatory fields and workflows validated?', 'Customer Service Content.eml', 'CS-M-24.2', '', 'master-data'),
  ('CS-M-25.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-025', 'Service Priority Codes', 'Are priority definitions unambiguous and consistently used?', 'Customer Service Content.eml', 'CS-M-25.1', '', 'master-data'),
  ('CS-M-25.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-025', 'Service Priority Codes', 'Are priority-to-SLA mappings documented?', 'Customer Service Content.eml', 'CS-M-25.2', '', 'master-data'),
  ('CS-M-26.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-026', 'Service Status Profiles', 'Are status rules and permitted transitions documented?', 'Customer Service Content.eml', 'CS-M-26.1', '', 'master-data'),
  ('CS-M-26.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-026', 'Service Status Profiles', 'Are overrides and exceptions controlled?', 'Customer Service Content.eml', 'CS-M-26.2', '', 'master-data'),
  ('CS-M-27.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-027', 'Service Organizations', 'Are service organizational assignments accurate?', 'Customer Service Content.eml', 'CS-M-27.1', '', 'master-data'),
  ('CS-M-27.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-027', 'Service Organizations', 'Are responsibilities and reporting lines clear?', 'Customer Service Content.eml', 'CS-M-27.2', '', 'master-data'),
  ('CS-M-28.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-028', 'Service Plants', 'Are service plant assignments aligned to fulfillment flows?', 'Customer Service Content.eml', 'CS-M-28.1', '', 'master-data'),
  ('CS-M-28.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-028', 'Service Plants', 'Are plant master settings periodically reviewed?', 'Customer Service Content.eml', 'CS-M-28.2', '', 'master-data'),
  ('CS-M-29.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-029', 'Storage Locations', 'Are spare-parts storage locations accurate and controlled?', 'Customer Service Content.eml', 'CS-M-29.1', '', 'master-data'),
  ('CS-M-29.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-029', 'Storage Locations', 'Are obsolete locations blocked?', 'Customer Service Content.eml', 'CS-M-29.2', '', 'master-data'),
  ('CS-M-30.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-030', 'Vendor / Supplier Master', 'Are service supplier records valid and free of duplicates?', 'Customer Service Content.eml', 'CS-M-30.1', '', 'master-data'),
  ('CS-M-30.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-030', 'Vendor / Supplier Master', 'Are supplier onboarding and changes approved?', 'Customer Service Content.eml', 'CS-M-30.2', '', 'master-data'),
  ('CS-M-31.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-031', 'Purchasing Info Records', 'Are supplier prices, lead times and conditions current?', 'Customer Service Content.eml', 'CS-M-31.1', '', 'master-data'),
  ('CS-M-31.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-031', 'Purchasing Info Records', 'Are obsolete records reviewed?', 'Customer Service Content.eml', 'CS-M-31.2', '', 'master-data'),
  ('CS-M-32.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-032', 'Service Activity Types', 'Are technician activity types and rates correctly mapped?', 'Customer Service Content.eml', 'CS-M-32.1', '', 'master-data'),
  ('CS-M-32.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-032', 'Service Activity Types', 'Are cost allocations validated?', 'Customer Service Content.eml', 'CS-M-32.2', '', 'master-data'),
  ('CS-M-33.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-033', 'Cost Centers', 'Are cost center assignments and validity dates accurate?', 'Customer Service Content.eml', 'CS-M-33.1', '', 'master-data'),
  ('CS-M-33.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-033', 'Cost Centers', 'Are ownership and posting restrictions maintained?', 'Customer Service Content.eml', 'CS-M-33.2', '', 'master-data'),
  ('CS-M-34.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-034', 'Profit Centers', 'Are profit center mappings aligned with service reporting?', 'Customer Service Content.eml', 'CS-M-34.1', '', 'master-data'),
  ('CS-M-34.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-034', 'Profit Centers', 'Are changes reviewed for financial impact?', 'Customer Service Content.eml', 'CS-M-34.2', '', 'master-data'),
  ('CS-M-35.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-035', 'Settlement Rules', 'Are transactional settlement receivers correctly derived?', 'Customer Service Content.eml', 'CS-M-35.1', '', 'master-data'),
  ('CS-M-35.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-035', 'Settlement Rules', 'Are exceptions identified before period close?', 'Customer Service Content.eml', 'CS-M-35.2', '', 'master-data'),
  ('CS-M-36.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-036', 'Measuring Points and Counters', 'Are meter definitions, units and readings reliable?', 'Customer Service Content.eml', 'CS-M-36.1', '', 'master-data'),
  ('CS-M-36.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-036', 'Measuring Points and Counters', 'Are anomalous readings reviewed?', 'Customer Service Content.eml', 'CS-M-36.2', '', 'master-data'),
  ('CS-M-37.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-037', 'Customer Service Addresses', 'Are sold-to, ship-to, bill-to and service locations accurate?', 'Customer Service Content.eml', 'CS-M-37.1', '', 'master-data'),
  ('CS-M-37.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-037', 'Customer Service Addresses', 'Are address changes synchronized across systems?', 'Customer Service Content.eml', 'CS-M-37.2', '', 'master-data'),
  ('CS-M-38.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-038', 'Document Information Records', 'Are technical documents current, accessible and version controlled?', 'Customer Service Content.eml', 'CS-M-38.1', '', 'master-data'),
  ('CS-M-38.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-038', 'Document Information Records', 'Are obsolete repair instructions removed from use?', 'Customer Service Content.eml', 'CS-M-38.2', '', 'master-data'),
  ('CS-M-39.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-039', 'Service Response Profiles', 'Are applicable response profile rules accurate and tested?', 'Customer Service Content.eml', 'CS-M-39.1', '', 'master-data'),
  ('CS-M-39.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-039', 'Service Response Profiles', 'Are changes aligned to contractual SLAs?', 'Customer Service Content.eml', 'CS-M-39.2', '', 'master-data'),
  ('CS-M-40.1', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-040', 'Service Calendar and Factory Calendar', 'Are holiday and working-time calendars accurate?', 'Customer Service Content.eml', 'CS-M-40.1', '', 'master-data'),
  ('CS-M-40.2', 'customer-service', 'master-data', 'tsg-cs-master-data-area', 'Customer Service Master Data', 'tsg-cs-md-object-040', 'Service Calendar and Factory Calendar', 'Are scheduling impacts of calendar changes tested?', 'Customer Service Content.eml', 'CS-M-40.2', '', 'master-data'),
  ('CS-INT-001', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-001', 'SD', 'Are order-to-cash handoffs and service billing reconciliation controlled?', 'Customer Service Content.eml', 'SD', 'Service billing, contracts, delivery and returns', 'subprocess'),
  ('CS-INT-002', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-002', 'MM', 'Are inventory postings and external services linked to service orders?', 'Customer Service Content.eml', 'MM', 'Spare parts, goods movements and external procurement', 'subprocess'),
  ('CS-INT-003', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-003', 'F&A', 'Do service invoices and adjustments reconcile to financial ledgers?', 'Customer Service Content.eml', 'F&A', 'AR, invoices, credit memos and financial postings', 'subprocess'),
  ('CS-INT-004', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-004', 'CO', 'Are service costs captured and settled to the correct objects?', 'Customer Service Content.eml', 'CO', 'Order costs, allocations and settlement', 'subprocess'),
  ('CS-INT-005', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-005', 'PM', 'Are technical object records shared without duplication or inconsistency?', 'Customer Service Content.eml', 'PM', 'Equipment, maintenance plans and technical objects', 'subprocess'),
  ('CS-INT-006', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-006', 'QM', 'Are quality issues traceable to service corrective actions?', 'Customer Service Content.eml', 'QM', 'Defects, inspections and quality notifications', 'subprocess'),
  ('CS-INT-007', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-007', 'PS', 'Are project/service costs and milestones synchronized?', 'Customer Service Content.eml', 'PS', 'Project-linked installations and service delivery', 'subprocess'),
  ('CS-INT-008', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-008', 'HR', 'Are technician records and resource assignments synchronized?', 'Customer Service Content.eml', 'HR', 'Workforce data, technician skills and availability', 'subprocess'),
  ('CS-INT-009', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-009', 'Warehouse Management', 'Are parts reservations, picks and goods issues reconciled?', 'Customer Service Content.eml', 'Warehouse Management', 'Warehouse picking and spare parts dispatch', 'subprocess'),
  ('CS-INT-010', 'integration', 'integration', 'tsg-int-cs-cross-module', 'Customer Service Interfaces', 'tsg-int-cs-target-010', '3rd party Interface', 'Are service transactions and field confirmations integrated end-to-end?', 'Customer Service Content.eml', '3rd party Interface', 'Service requests, dispatch and field execution', 'subprocess');

-- Fail closed for any collisions or missing source data, before inserting Question Bank records.
DO $validate$
BEGIN
 IF (SELECT count(*) FROM pg_temp.tsg_customer_service_questions)<>162 OR
   (SELECT count(*) FROM pg_temp.tsg_customer_service_questions WHERE domain_id='customer-service' AND element_id='business-process')<>72 OR
   (SELECT count(*) FROM pg_temp.tsg_customer_service_questions WHERE domain_id='customer-service' AND element_id='master-data')<>80 OR
   (SELECT count(*) FROM pg_temp.tsg_customer_service_questions WHERE domain_id='integration' AND element_id='integration')<>10 THEN
    RAISE EXCEPTION 'Customer Service source dataset has missing or misclassified rows';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_customer_service_questions t JOIN public.question_bank q ON q.id=t.question_id
   WHERE q.content->>'importBatch' IS DISTINCT FROM 'tsg-customer-service-20261021') THEN
   RAISE EXCEPTION 'Question ID already exists from a different import. Existing data was not changed.';
 END IF;
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_customer_service_questions t
  WHERE length(btrim(t.question_text))<20 OR right(btrim(t.question_text),1)<>'?' OR
        length(t.category_name)>150 OR length(coalesce(t.detail_name,''))>120) THEN
   RAISE EXCEPTION 'Question wording incomplete or catalog labels invalid';
 END IF;
END;
$validate$;

-- Reuse existing category relationships: 36 Business Processes, one common Master Data area,
-- one Integration category. The source has no Master Data area, so we use a neutral grouping.
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT DISTINCT ON (category_id) category_id,
 CASE WHEN element_id='business-process' THEN 'operational' ELSE 'support' END,
 NULL,category_name,'Customer Service source category',
 'Assess documentation, control ownership and execution evidence.'
FROM pg_temp.tsg_customer_service_questions ORDER BY category_id
ON CONFLICT(id) DO NOTHING;
DO $categories$
BEGIN
 IF EXISTS(SELECT 1 FROM (SELECT DISTINCT category_id,category_name,element_id FROM pg_temp.tsg_customer_service_questions) t
   LEFT JOIN public.process_catalog p ON p.id=t.category_id
   WHERE p.id IS NULL OR p.name IS DISTINCT FROM t.category_name OR p.parent_id IS NOT NULL OR
    p.type_id IS DISTINCT FROM CASE WHEN t.element_id='business-process' THEN 'operational' ELSE 'support' END) THEN
  RAISE EXCEPTION 'Conflicting category ID, parent or type; no existing category was modified';
 END IF;
END;
$categories$;

-- The Integration target uses the already-supported Subprocess/Activity catalog.
INSERT INTO public.process_catalog(id,type_id,parent_id,name,description,example)
SELECT DISTINCT ON(detail_id) detail_id,'support',category_id,detail_name,
 'Integration interface target from Customer Service source','Monitor and reconcile interface controls.'
FROM pg_temp.tsg_customer_service_questions WHERE detail_kind='subprocess' ORDER BY detail_id
ON CONFLICT(id) DO NOTHING;
DO $targets$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_customer_service_questions t
   LEFT JOIN public.process_catalog p ON p.id=t.detail_id
   WHERE t.detail_kind='subprocess' AND
       (p.id IS NULL OR p.name IS DISTINCT FROM t.detail_name OR p.parent_id IS DISTINCT FROM t.category_id
        OR p.type_id IS DISTINCT FROM 'support')) THEN
  RAISE EXCEPTION 'Conflicting Integration target ID';
 END IF;
END;
$targets$;

-- 40 Master Data objects are attached to the neutral Customer Service Master Data area.
INSERT INTO public.master_data_objects(id,domain_id,category_id,name,description)
SELECT DISTINCT ON(detail_id) detail_id,domain_id,category_id,detail_name,
 'Customer Service Master Data object from original email'
FROM pg_temp.tsg_customer_service_questions WHERE detail_kind='master-data' ORDER BY detail_id
ON CONFLICT(id) DO NOTHING;
DO $objects$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_temp.tsg_customer_service_questions t
  LEFT JOIN public.master_data_objects m ON m.id=t.detail_id
  WHERE t.detail_kind='master-data' AND (m.id IS NULL OR m.domain_id IS DISTINCT FROM t.domain_id OR
       m.category_id IS DISTINCT FROM t.category_id OR m.name IS DISTINCT FROM t.detail_name)) THEN
   RAISE EXCEPTION 'Conflicting Customer Service Data Object ID or category';
 END IF;
END;
$objects$;

-- Additive publishing, no DELETE, retirement, or modification of earlier questions.
WITH start_pos AS (SELECT COALESCE(MAX(position),-1)+1 AS first_pos FROM public.question_bank),
 ordered AS (SELECT t.*, row_number() OVER (ORDER BY CASE WHEN element_id='business-process' THEN 0
     WHEN element_id='master-data' THEN 1 ELSE 2 END,question_id) AS seq
  FROM pg_temp.tsg_customer_service_questions t)
INSERT INTO public.question_bank(id,content,position,active)
SELECT t.question_id,
 jsonb_build_object(
  'id',t.question_id,'domain',t.domain_id,'subcategory',t.category_name,
  'question',t.question_text,
  'description',CASE WHEN t.source_description<>'' THEN t.source_description
    ELSE 'Assess process maturity and control evidence for this service capability.' END,
  'responseType','maturity','weight',1,'quickAssessment',false,'detailedAssessment',true,
  'required',true,'allowComments',true,'notApplicableAllowed',true,'scoringRule','standard',
  'processTypeId',CASE WHEN t.element_id='business-process' THEN 'operational' ELSE 'support' END,
  'processCategoryId',t.category_id,'processCategoryName',t.category_name,
  'domainElementId',t.element_id,
  'domainElementName',CASE t.element_id WHEN 'master-data' THEN 'Master Data'
    WHEN 'integration' THEN 'Integration' ELSE 'Business Process' END,
  'importBatch','tsg-customer-service-20261021',
  'classificationNeedsReview',true,
  'sourceRecordId',t.source_record_id,'sourceWorkbook',t.source_filename,
  'sourceQuestionOrigin','verbatim from email'
 ) || CASE WHEN t.detail_kind='master-data' THEN
   jsonb_build_object('dataObjectId',t.detail_id,'dataObjectName',t.detail_name)
  WHEN t.detail_kind='subprocess' THEN
   jsonb_build_object('subprocessId',t.detail_id,'subprocessName',t.detail_name)
  ELSE '{}'::jsonb END,
 p.first_pos+t.seq-1,true
FROM ordered t CROSS JOIN start_pos p
ON CONFLICT(id) DO NOTHING;

DO $verify$
BEGIN
 IF (SELECT count(*) FROM public.question_bank q JOIN pg_temp.tsg_customer_service_questions t
   ON q.id=t.question_id WHERE q.content->>'importBatch'='tsg-customer-service-20261021')<>162 THEN
   RAISE EXCEPTION 'Customer Service insertion count not 162; transaction rolled back';
 END IF;
END;
$verify$;
COMMIT;
