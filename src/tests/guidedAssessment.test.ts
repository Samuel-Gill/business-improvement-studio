import {describe,it,expect} from 'vitest';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {createAssessment,getQuestions,getMissingRequired,upgradeAssessment,isAnswered} from '../services/assessmentService';
import {analyzeAssessment} from '../services/scoringService';
import {getRecommendations} from '../services/recommendationService';
import {DEFAULT_PROCESSES,DEFAULT_PROCESS_TYPES,processContext,provisionalClassification} from '../data/processCatalog';
import type {CompanyInfo} from '../types/assessment';
const company:CompanyInfo={organizationName:'Example Test Company',industry:'Services',contactPerson:'Example',contactEmail:'example@example.org',assessmentType:'quick',consent:true,numberOfLocations:2};
const onlyHRFinance=['hr','finance'];
describe('client-specific assessment snapshots',()=>{
  it('freezes selected domains and excludes all unassigned areas',()=>{
    const record=createAssessment(company,'quick',{},assessmentQuestions,onlyHRFinance);
    expect(record.selectedDomains).toEqual(onlyHRFinance);
    expect(record.questionSnapshot.length).toBe(10);
    expect(getQuestions(record).every(q=>onlyHRFinance.includes(q.domain))).toBe(true);
    expect(getMissingRequired(record)).toHaveLength(10);
  });
  it('counts progress only among selected questions',()=>{
    const record=createAssessment(company,'quick',{},assessmentQuestions,onlyHRFinance);
    const first=getQuestions(record)[0];
    expect(isAnswered(record.answers,first.id)).toBe(false);
    record.answers[first.id]={value:'Optimized',updatedAt:new Date().toISOString()};
    const score=analyzeAssessment(record);
    expect(score.domains.map(d=>d.domain).sort()).toEqual(['finance','hr']);
    expect(score.answered).toBe(1);
    expect(score.total).toBe(10);
    expect(score.completion).toBe(10);
    expect(score.highRisk.every(domain=>onlyHRFinance.includes(domain))).toBe(true);
  });
  it('removes unassessed areas from findings and recommendations',()=>{
    const record=createAssessment(company,'quick',{},assessmentQuestions,onlyHRFinance);
    const included=record.questionSnapshot.find(q=>q.domain==='finance')!;
    record.answers[included.id]={value:'Not Established',updatedAt:new Date().toISOString()};
    record.answers['LEG-01']={value:'Not Established',updatedAt:new Date().toISOString()};
    expect(getRecommendations(record).every(r=>onlyHRFinance.includes(r.domain))).toBe(true);
  });
  it('preserves earlier snapshots when a newer assignment differs',()=>{
    const earlier=createAssessment(company,'quick',{},assessmentQuestions,onlyHRFinance);
    const later=createAssessment(company,'quick',{},assessmentQuestions,['operations']);
    expect(getQuestions(earlier).every(q=>onlyHRFinance.includes(q.domain))).toBe(true);
    expect(getQuestions(later).every(q=>q.domain==='operations')).toBe(true);
  });
  it('extends to detailed using the current published bank without mixing excluded domains',()=>{
    const quick=createAssessment(company,'quick',{},assessmentQuestions,onlyHRFinance);
    const detailed=upgradeAssessment(quick,assessmentQuestions,onlyHRFinance);
    expect(getQuestions(detailed).length).toBe(30);
    expect(getQuestions(detailed).every(q=>onlyHRFinance.includes(q.domain))).toBe(true);
  });
  it('rejects empty or irrelevant client-specific scopes',()=>{
    expect(()=>createAssessment(company,'quick',{},assessmentQuestions,[])).toThrow();
    expect(()=>createAssessment(company,'quick',{},assessmentQuestions,['nonexistent'])).toThrow();
  });
});
describe('process classifications',()=>{
  it('provides a practical explanation and example for the default process mapping',()=>{
    const classified=provisionalClassification(assessmentQuestions.find(q=>q.domain==='finance')!);
    const context=processContext(classified,DEFAULT_PROCESS_TYPES,DEFAULT_PROCESSES);
    expect(context.type?.name).toBe('Support');
    expect(context.process?.name).toBe('Finance and Accounting');
    expect(context.example.length).toBeGreaterThan(10);
    expect(classified.classificationNeedsReview).toBe(true);
  });
  it('respects verified question-level process descriptions and examples',()=>{
    const question={...assessmentQuestions[0],processTypeId:'operational',processCategoryId:'order-to-cash',processDescription:'Custom description',processExample:'Custom example'};
    const context=processContext(question,DEFAULT_PROCESS_TYPES,DEFAULT_PROCESSES);
    expect(context.type?.name).toContain('Operational');
    expect(context.description).toBe('Custom description');
    expect(context.example).toBe('Custom example');
  });
});
