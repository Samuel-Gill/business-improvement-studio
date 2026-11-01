import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {assessmentAreaDefinitions,getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';

const expectedDomains=['legal','hr','customer-service','sales-distribution','materials-management','finance','ocm','integration','technology'];

describe('assessment area explanations',()=>{
  it('defines all nine published assessment areas, with useful summary and full guidance',()=>{
    expect(Object.keys(assessmentAreaDefinitions).sort()).toEqual([...expectedDomains].sort());
    for(const id of expectedDomains){
      const definition=getAssessmentAreaDefinition(id);
      expect(definition?.summary.length).toBeGreaterThan(30);
      expect(definition?.overview.length).toBeGreaterThan(100);
      expect(definition?.focus.length).toBeGreaterThan(70);
    }
  });
  it('uses stable domain IDs and preserves dynamic/custom area descriptions',()=>{
    expect(getAssessmentAreaDefinition('unknown-custom-area')).toBeUndefined();
    expect(getAssessmentAreaDefinition('__proto__')).toBeUndefined();
    expect(getAssessmentAreaDefinition('')).toBeUndefined();
  });
  it('renders accessible, optional, collapsible guidance, without navigation or form controls',()=>{
    const html=renderToStaticMarkup(<AssessmentAreaExplanation domainId="legal" domainLabel="Legal & Compliance"/>);
    expect(html).toContain('<details');
    expect(html).toContain('<summary');
    expect(html).toContain('About Legal &amp; Compliance');
    expect(html).toContain('People, Organization, Processes, Information and Technology (POPIT)');
    expect(html).not.toContain('<button');
    expect(renderToStaticMarkup(<AssessmentAreaExplanation domainId="custom" domainLabel="Custom"/>)).toBe('');
  });
  it('keeps the assessment terminology grounded in the provided source descriptions',()=>{
    expect(getAssessmentAreaDefinition('ocm')?.overview).toContain('Organizational Change Management (OCM)');
    expect(getAssessmentAreaDefinition('finance')?.overview).toContain('Financial Accounting & Controlling (FI/CO)');
    expect(getAssessmentAreaDefinition('sales-distribution')?.overview).toContain('Order-to-Cash (O2C)');
    expect(getAssessmentAreaDefinition('materials-management')?.overview).toContain('Procure-to-Pay (P2P)');
    expect(getAssessmentAreaDefinition('technology')?.overview).toContain('hybrid');
    expect(getAssessmentAreaDefinition('integration')?.overview).toContain('business applications');
    expect(getAssessmentAreaDefinition('integration')?.focus).toContain('interface reliability');
  });
});
