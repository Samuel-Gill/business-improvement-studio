/**
 * Consultant-provided descriptions of the published assessment inventories.
 * Keyed by stable domain ID: UI labels can change without changing saved records.
 * Custom assessment areas deliberately fall back to their database descriptions.
 */
export interface AssessmentAreaDefinition {
  summary: string;
  overview: string;
  focus: string;
}

export const assessmentAreaDefinitions: Readonly<Record<string, AssessmentAreaDefinition>> = {
  legal: {
    summary: 'Legal obligations, regulatory compliance, controls, risk, privacy and contracts.',
    overview: 'The TSG Legal & Compliance assessment inventories the processes used to manage legal obligations, regulatory compliance, internal controls, risk management, data privacy, contractual governance and compliance monitoring.',
    focus: 'Processes are examined through People, Organization, Processes, Information and Technology (POPIT) to identify operational effectiveness, compliance exposure, control maturity and improvement opportunities.'
  },
  hr: {
    summary: 'Business processes and master data across the full employee lifecycle.',
    overview: 'The TSG Human Resources assessment covers workforce planning and recruitment through employee development, retirement and offboarding, together with HR administration, payroll, benefits, compliance and reporting.',
    focus: 'It assesses both the HR processes that support employees and the master data and integrations that connect HR with other business functions.'
  },
  'customer-service': {
    summary: 'Customer service operations, service delivery, billing and supporting master data.',
    overview: 'The Customer Service assessment examines service requests, notifications, orders and contracts, along with equipment maintenance, repairs, warranties, spare parts, service delivery, billing and customer support.',
    focus: 'It looks for process gaps, operational inefficiencies, integration issues, data quality concerns and opportunities to improve service operations.'
  },
  'sales-distribution': {
    summary: 'The end-to-end Order-to-Cash cycle, from customer management through billing.',
    overview: 'The Sales & Distribution assessment follows the Order-to-Cash (O2C) cycle, including customer management, quotations, contracts, sales orders, pricing, delivery, shipping and billing.',
    focus: 'It also considers the business processes and master data that connect SD with Finance, Materials Management and other enterprise functions.'
  },
  'materials-management': {
    summary: 'The end-to-end Procure-to-Pay cycle and its processes, controls and master data.',
    overview: 'The Materials Management assessment covers the Procure-to-Pay (P2P) lifecycle: procurement, external services, inventory management, goods receipts, invoice verification and supplier management.',
    focus: 'It examines process standardization, controls, system integration and operational performance across MM processes and master data.'
  },
  finance: {
    summary: 'Financial transactions, accounting controls, reporting, cash and financial close.',
    overview: 'The Financial Accounting & Controlling (FI/CO) assessment covers financial transactions, accounting controls, statutory reporting, cash management and financial close activities.',
    focus: 'It also examines integration with Controlling, Materials Management, Sales & Distribution, Asset Accounting, Treasury and other functions, supporting process improvement, implementation, migration and audit work.'
  },
  ocm: {
    summary: 'Preparing people, leadership and operations for sustainable organizational change.',
    overview: 'Organizational Change Management (OCM) supports business process implementations, upgrades, cloud migrations, business transformations and post-go-live optimization.',
    focus: 'It assesses how people, processes, organizational structures, technology and leadership align to achieve the intended business outcomes.'
  },
  integration: {
    summary: 'Connecting business processes, systems and information flows across functions.',
    overview: 'The Integration assessment examines how information moves between business applications and functional areas, including sales, procurement, inventory, finance and operational services.',
    focus: 'It evaluates interface reliability, data accuracy and reconciliation, monitoring, ownership, exception handling and security controls to identify gaps that can disrupt end-to-end business processes.'
  },
  technology: {
    summary: 'Infrastructure stability, performance, security, resilience and scalability.',
    overview: 'The TSG Technical Infrastructure assessment evaluates the stability, performance, security, scalability, resilience and operational effectiveness of an organization’s technical landscape, whether on-premises, hybrid or cloud-based.',
    focus: 'It identifies technical risk, infrastructure weaknesses, operational inefficiencies, compliance gaps and opportunities for improvement.'
  }
};

export function getAssessmentAreaDefinition(domainId: string): AssessmentAreaDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(assessmentAreaDefinitions, domainId)
    ? assessmentAreaDefinitions[domainId]
    : undefined;
}
