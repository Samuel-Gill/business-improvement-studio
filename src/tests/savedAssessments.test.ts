import {describe,it,expect} from 'vitest';
import {createAssessment,getQuestions} from '../services/assessmentService';
import {getDraftSummary,getSavedDrafts} from '../services/draftService';
import {assessmentQuestions} from '../data/assessmentQuestions';
import type {CompanyInfo} from '../types/assessment';

const company:CompanyInfo={organizationName:'Demo Company',industry:'Services',contactPerson:'Demo',contactEmail:'demo@example.org',assessmentType:'quick',consent:true};
describe('saved assessment resume information',()=>{
  it('hides newly opened and pre-existing empty drafts without deleting records',()=>{
    const draft=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
    draft.lastQuestionId=getQuestions(draft)[2].id;
    draft.answers[getQuestions(draft)[0].id]={value:null,comment:'A note alone',updatedAt:draft.updatedAt};
    const records=[draft];
    expect(getSavedDrafts(records)).toEqual([]);
    expect(records).toHaveLength(1);
    for(const value of ['unknown','not_applicable']){draft.answers[getQuestions(draft)[0].id]={value,updatedAt:draft.updatedAt};expect(getSavedDrafts(records)).toHaveLength(1);}
    for(const value of ['', '   ', null, [], [' '], Number.NaN]){draft.answers[getQuestions(draft)[0].id]={value,updatedAt:draft.updatedAt};expect(getSavedDrafts(records)).toEqual([]);}
    draft.answers[getQuestions(draft)[0].id]={value:0,updatedAt:draft.updatedAt};expect(getSavedDrafts(records)).toHaveLength(1);
    draft.stage='submitted';expect(getSavedDrafts(records)).toEqual([]);
  });
  it('lists only unfinished non-demo records in last-saved order',()=>{
    const older=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
    const newer=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
    older.answers[getQuestions(older)[0].id]={value:'unknown',updatedAt:older.updatedAt};
    newer.answers[getQuestions(newer)[0].id]={value:'not_applicable',updatedAt:newer.updatedAt};
    older.updatedAt='2026-01-01T00:00:00.000Z';
    newer.updatedAt='2026-01-02T00:00:00.000Z';
    const submitted={...createAssessment(company,'quick',{},assessmentQuestions,['hr']),stage:'submitted' as const};
    const demo={...createAssessment(company,'quick',{},assessmentQuestions,['hr']),isDemo:true};
    expect(getSavedDrafts([older,submitted,newer,demo]).map(r=>r.id)).toEqual([newer.id,older.id]);
  });
  it('counts only questions in the original assigned domains',()=>{
    const draft=createAssessment(company,'quick',{},assessmentQuestions,['hr','finance']);
    const questions=getQuestions(draft);
    expect(getDraftSummary(draft).total).toBe(10);
    draft.answers[questions[0].id]={value:'Established',updatedAt:new Date().toISOString()};
    expect(getDraftSummary(draft)).toMatchObject({answered:1,total:10,percent:10,allAnswered:false});
  });
  it('remembers the last question rather than making a new assessment',()=>{
    const draft=createAssessment(company,'quick',{},assessmentQuestions,['hr']);
    const questions=getQuestions(draft);
    draft.lastQuestionId=questions[3].id;
    expect(getDraftSummary(draft).resumeQuestion).toBe(4);
  });
  it('marks an answered draft ready for review without submitting it',()=>{
    const draft=createAssessment(company,'quick',{},assessmentQuestions,['finance']);
    for(const question of getQuestions(draft))draft.answers[question.id]={value:'Established',updatedAt:new Date().toISOString()};
    expect(getDraftSummary(draft)).toMatchObject({percent:100,allAnswered:true});
    expect(draft.stage).toBe('draft');
  });
});
