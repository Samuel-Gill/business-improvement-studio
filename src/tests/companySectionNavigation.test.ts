import {describe,expect,it} from 'vitest';
import {nextUnansweredCompanySectionIndex,shouldAdvanceCompanySection} from '../services/companySectionNavigation';
import type {Answer,AssessmentQuestion} from '../types/assessment';

const question=(id:string,conditionalRules?:AssessmentQuestion['conditionalRules']):AssessmentQuestion=>({
 id,domain:'hr',subcategory:'Team test',question:`Question ${id}`,responseType:'maturity',
 weight:1,quickAssessment:false,detailedAssessment:true,required:true,allowComments:true,
 conditionalRules
});
const answer=(value:Answer['value']):Answer=>({value,updatedAt:'2026-01-01T00:00:00Z'});

describe('company team section question auto-advance',()=>{
 it('advances on single-choice selections including unknown and not applicable',()=>{
  for(const responseType of ['maturity','agreement','likelihood','yes_no_partial','single'] as const){
   for(const value of ['Established','unknown','not_applicable']){
    expect(shouldAdvanceCompanySection(responseType,{value})).toBe(true);
   }
  }
 });
 it('does not interrupt multi-select, free entry, comments, evidence or clearing',()=>{
  for(const responseType of ['multi','number','currency','percentage','date'] as const){
   expect(shouldAdvanceCompanySection(responseType,{value:'Established'})).toBe(false);
  }
  expect(shouldAdvanceCompanySection('maturity',{comment:'Evidence'})).toBe(false);
  expect(shouldAdvanceCompanySection('maturity',{evidence:'documented'})).toBe(false);
  expect(shouldAdvanceCompanySection('maturity',{value:null})).toBe(false);
  expect(shouldAdvanceCompanySection('maturity',{value:''})).toBe(false);
 });
 it('skips already answered questions and wraps once to earlier unanswered questions',()=>{
  const bank=[question('a'),question('b'),question('c'),question('d')];
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('Established'),b:answer('Developing')},'a')).toBe(2);
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('Established'),c:answer('Developing'),d:answer('Established')},'d')).toBe(1);
 });
 it('does not advance after the last visible question has been answered',()=>{
  const bank=[question('a'),question('b')];
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('Established'),b:answer('Established')},'b')).toBeNull();
  expect(nextUnansweredCompanySectionIndex([question('only')],{only:answer('Established')},'only')).toBeNull();
 });
 it('respects newly visible and hidden conditional questions',()=>{
  const bank=[question('a'),question('conditional',[{questionId:'a',operator:'equals',value:'Established'}]),question('c')];
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('Established')},'a')).toBe(1);
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('Developing')},'a')).toBe(1);
 });
 it('does not revisit unknown or not applicable selections as unanswered',()=>{
  const bank=[question('a'),question('b'),question('c')];
  expect(nextUnansweredCompanySectionIndex(bank,{a:answer('unknown'),b:answer('not_applicable')},'a')).toBe(2);
 });
});
