import {describe,it,expect} from 'vitest';
import {mayViewFindings} from '../services/reviewAccess';
import type {AssessmentRecord} from '../types/assessment';
const record={stage:'submitted',reviewStatus:'pending'} as AssessmentRecord;
describe('consultant-reviewed findings access',()=>{
  it('keeps client cloud findings hidden while pending',()=>{
    expect(mayViewFindings(record,true,false)).toBe(false);
  });
  it('lets admins review pending submissions',()=>{
    expect(mayViewFindings(record,true,true)).toBe(true);
  });
  it('releases client findings after approval only',()=>{
    expect(mayViewFindings({...record,reviewStatus:'ready'},true,false)).toBe(true);
  });
  it('keeps draft assessments without results',()=>{
    expect(mayViewFindings({...record,stage:'draft',reviewStatus:'ready'},true,false)).toBe(false);
  });
  it('retains existing local-mode results after submission',()=>{
    expect(mayViewFindings(record,false,false)).toBe(true);
  });
});
