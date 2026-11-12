import {describe,expect,it} from 'vitest';
import {companySubmissionBlockers} from '../services/companySubmissionReadiness';

describe('company assessment final submission guidance',()=>{
 it('identifies a missing profile even when every team section has been submitted',()=>{
  expect(companySubmissionBlockers({totalSections:3,submittedSections:3,profileSaved:false,authorized:false})).toEqual([
   'Complete and save your Organization Profile, including the authorization checkbox.'
  ]);
 });
 it('tells the administrator to record missing authorization when profile is saved',()=>{
  expect(companySubmissionBlockers({totalSections:3,submittedSections:3,profileSaved:true,authorized:false})).toEqual([
   'Open your Organization Profile, check the authorization box, and save it to approve the company submission.'
  ]);
 });
 it('counts outstanding sections without hiding profile requirements',()=>{
  expect(companySubmissionBlockers({totalSections:3,submittedSections:2,profileSaved:false,authorized:false})).toEqual([
   '1 department section still needs to be submitted.',
   'Complete and save your Organization Profile, including the authorization checkbox.'
  ]);
 });
 it('returns no blockers only when all final-submission requirements are satisfied',()=>{
  expect(companySubmissionBlockers({totalSections:3,submittedSections:3,profileSaved:true,authorized:true})).toEqual([]);
 });
 it('does not treat an assessment with zero assigned sections as ready',()=>{
  expect(companySubmissionBlockers({totalSections:0,submittedSections:0,profileSaved:true,authorized:true})).toEqual([
   'No department sections have been assigned to this assessment yet.'
  ]);
 });
});
