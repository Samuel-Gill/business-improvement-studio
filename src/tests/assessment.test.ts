import {describe,it,expect} from 'vitest';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {createQuestionSnapshot,createAssessment,getQuestions,getMissingRequired,upgradeAssessment,validateQuestionBank} from '../services/assessmentService';
import {analyzeAssessment,scoreBand,scoreQuestion} from '../services/scoringService';
import {getRecommendations} from '../services/recommendationService';
import {makeDemoRecord} from '../data/demoData';
import type {Answer,AssessmentQuestion,CompanyInfo} from '../types/assessment';
const company:CompanyInfo={organizationName:'Test Inc',industry:'Other',organizationSize:'1–10 employees',contactPerson:'A. Tester',contactEmail:'test@example.org',assessmentType:'quick',consent:true};
const a=(v:Answer['value']):Answer=>({value:v,updatedAt:'2026-01-01T00:00:00Z'});
const byId=(id:string)=>assessmentQuestions.find(q=>q.id===id)!;
describe('question bank',()=>{
  it('contains 75 unique and valid questions across 5 domains',()=>{
    expect(assessmentQuestions).toHaveLength(75);expect(validateQuestionBank(assessmentQuestions)).toEqual([]);
    expect(new Set(assessmentQuestions.map(q=>q.id)).size).toBe(75);
    expect(new Set(assessmentQuestions.map(q=>q.domain)).size).toBe(5);
  });
  it('uses 25 selected shared-bank questions for quick assessment',()=>{
    expect(assessmentQuestions.filter(q=>q.quickAssessment)).toHaveLength(25);
    expect(assessmentQuestions.filter(q=>q.detailedAssessment)).toHaveLength(75);
  });
  it('retains stable IDs and rejects invalid weights',()=>{
    const altered=createQuestionSnapshot({'FIN-01':{weight:0}});expect(validateQuestionBank(altered).length).toBeGreaterThan(0);
  });
});
describe('scoring',()=>{
  it('scores positive maturity 1 to 5',()=>{
    expect(scoreQuestion(byId('LEG-01'),a('Not Established'))).toBe(1);
    expect(scoreQuestion(byId('LEG-01'),a('Optimized'))).toBe(5);
  });
  it('reverse scores negatively framed likelihood',()=>{
    expect(scoreQuestion(byId('OPE-04'),a('Very Likely'))).toBe(1);
    expect(scoreQuestion(byId('OPE-04'),a('Very Unlikely'))).toBe(5);
  });
  it('treats unknown, missing, NA and informational metrics as unscored',()=>{
    expect(scoreQuestion(byId('FIN-01'),a('unknown'))).toBeNull();
    expect(scoreQuestion(byId('FIN-01'),a('not_applicable'))).toBeNull();
    expect(scoreQuestion(byId('FIN-01'))).toBeNull();
    expect(scoreQuestion(byId('FIN-13'),a(400000))).toBeNull();
  });
  it('scores yes / partially / no',()=>{
    expect(scoreQuestion(byId('LEG-06'),a('Yes'))).toBe(5);
    expect(scoreQuestion(byId('LEG-06'),a('Partially'))).toBe(3);
    expect(scoreQuestion(byId('LEG-06'),a('No'))).toBe(1);
  });
  it('respects exact configured thresholds',()=>{
    expect(scoreBand(1.79).label).toBe('Critical');expect(scoreBand(1.8).label).toBe('Developing');
    expect(scoreBand(2.60).label).toBe('Needs Improvement');expect(scoreBand(3.40).label).toBe('Established');
    expect(scoreBand(4.2).label).toBe('Optimized');
  });
  it('normalizes weighted domain scores and equally weights assessed domains',()=>{
    const rec=createAssessment(company,'quick');rec.answers['LEG-01']=a('Established');
    rec.answers['FIN-01']=a('Not Established');
    const result=analyzeAssessment(rec);
    expect(result.domains.find(d=>d.domain==='legal')?.score).toBe(4);
    expect(result.domains.find(d=>d.domain==='finance')?.score).toBe(1);
    expect(result.overall).toBe(2.5);
  });
  it('counts unknown as responded while omitting it from score',()=>{
    const rec=createAssessment(company,'quick');rec.answers['LEG-01']=a('unknown');
    const result=analyzeAssessment(rec);expect(result.answered).toBe(1);
    expect(result.scoredCount).toBe(0);expect(result.overall).toBeNull();
  });
});
describe('flow, recommendations and snapshots',()=>{
  it('allows conditional inventory questions only when inventory applies',()=>{
    const rec=createAssessment({...company,assessmentType:'detailed'},'detailed');
    expect(getQuestions(rec).some(q=>q.id==='OPE-13')).toBe(false);
    rec.answers['OPE-12']=a('Yes');expect(getQuestions(rec).some(q=>q.id==='OPE-13')).toBe(true);
    rec.answers['OPE-12']=a('No');expect(getQuestions(rec).some(q=>q.id==='OPE-13')).toBe(false);
  });
  it('preserves compatible answers on quick-to-detailed upgrade',()=>{
    const rec=createAssessment(company,'quick');rec.answers['LEG-01']={...a('Optimized'),comment:'Current log exists'};
    const upgraded=upgradeAssessment(rec);expect(upgraded.type).toBe('detailed');
    expect(upgraded.id).not.toBe(rec.id);expect(upgraded.answers['LEG-01'].comment).toBe('Current log exists');
    expect(rec.type).toBe('quick');expect(getQuestions(upgraded).length).toBeGreaterThan(getQuestions(rec).length);
  });
  it('links proposed actions to low-scoring answers only',()=>{
    const rec=createAssessment(company,'quick');rec.answers['FIN-01']=a('Not Established');rec.answers['FIN-02']=a('Strongly Agree');
    const recs=getRecommendations(rec);expect(recs.some(r=>r.questionId==='FIN-01')).toBe(true);
    expect(recs.some(r=>r.questionId==='FIN-02')).toBe(false);
    expect(recs.find(r=>r.questionId==='FIN-01')?.action).toContain('13-week cash flow');
  });
  it('retains original historical question wording after defaults are locally overridden',()=>{
    const record=createAssessment(company,'quick');const previous=record.questionSnapshot.find(q=>q.id==='FIN-01')?.question;
    const changed=createQuestionSnapshot({'FIN-01':{question:'Alternative wording'}});
    expect(record.questionSnapshot.find(q=>q.id==='FIN-01')?.question).toBe(previous);
    expect(changed.find(q=>q.id==='FIN-01')?.question).toBe('Alternative wording');
  });
  it('derives meaningful sample scores and comments from actual demo responses',()=>{
    const demo=makeDemoRecord('detailed');const analysis=analyzeAssessment(demo);
    expect(demo.isDemo).toBe(true);expect(analysis.scoredCount).toBeGreaterThan(60);
    expect(analysis.domains.filter(d=>d.score!==null)).toHaveLength(5);
    expect(Object.values(demo.answers).some(v=>Boolean(v.comment))).toBe(true);
    expect(getRecommendations(demo).length).toBeGreaterThan(0);
  });
  it('requires unanswered essential questions before submission',()=>{
    const rec=createAssessment(company,'quick');expect(getMissingRequired(rec)).toHaveLength(25);
    for(const q of getQuestions(rec))rec.answers[q.id]=a('unknown');
    expect(getMissingRequired(rec)).toHaveLength(0);
  });
});
