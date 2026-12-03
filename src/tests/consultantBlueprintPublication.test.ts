import {describe,expect,it} from 'vitest';
import {makeDemoRecord} from '../data/demoData';
import {getRecommendations} from '../services/recommendationService';
import {analyzeAssessment} from '../services/scoringService';
import {makePdf} from '../services/pdfService';

describe('consultant blueprint overlays do not alter assessment evidence',()=>{
  it('applies saved consultant action, owner, timeline and status to findings',()=>{
    const original=makeDemoRecord('detailed');
    const first=getRecommendations(original)[0];
    expect(first).toBeDefined();
    const revised={...original,recommendationEdits:{[first.id]:{
      action:'Consultant-approved plan for the next reporting cycle',
      suggestedOwner:'Operations director',timeframe:'0–30 days' as const,status:'In progress' as const
    }}};
    const edited=getRecommendations(revised).find(rec=>rec.id===first.id);
    expect(edited?.action).toBe('Consultant-approved plan for the next reporting cycle');
    expect(edited?.suggestedOwner).toBe('Operations director');
    expect(edited?.status).toBe('To be Reviewed');
    expect(revised.recommendationEdits[first.id].status).toBe('In progress');
    expect(edited?.timeframe).toBe('0–30 days');
    expect(original.answers).toEqual(revised.answers);
    expect(analyzeAssessment(original).overall).toEqual(analyzeAssessment(revised).overall);
    expect(getRecommendations(original).find(rec=>rec.id===first.id)?.action).toBe(first.action);
  });
  it('renders revised actions in the same client PDF template used at release',async()=>{
    const base=makeDemoRecord('detailed');
    const action=getRecommendations(base)[0];
    expect(action).toBeDefined();
    const revised={...base,recommendationEdits:{[action.id]:{
      action:'Approve the revised invoice and onboarding control plan',
      suggestedOwner:'Company leadership',timeframe:'31–60 days' as const,status:'Proposed' as const
    }}};
    const pdf=await makePdf(revised,'client');
    const commands=((pdf.internal as unknown as {pages:string[][]}).pages).flat().join('\n');
    expect(commands).toContain('Approve the revised invoice and onboarding control plan');
    expect(commands).toContain('Recommendation Status: To be Reviewed');
    expect(commands).not.toContain('Recommendation Status: Proposed');
  });
});
