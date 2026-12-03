import type {AssessmentRecord,Recommendation} from '../types/assessment';
import {getQuestions} from './assessmentService';
import {recommendationRules,fallbackRules} from '../data/recommendationRules';
import {scoreQuestion} from './scoringService';
// Done remains a valid historical value; the current interface presents it as Completed.
export const recommendationStatuses=['Proposed','In progress','To be Reviewed','Completed'] as const;
export function recommendationStatusLabel(status:Recommendation['status']):typeof recommendationStatuses[number]{
  return status==='Done'?'Completed':status||'Proposed';
}
export function getRecommendations(record:AssessmentRecord):Recommendation[]{
  const quick=record.type==='quick';
  const raw:Recommendation[]=getQuestions(record).flatMap(q=>{
    const answer=record.answers[q.id]; const score=scoreQuestion(q,answer);
    if(score===null||score>=3.4)return [];
    const ruleKey=q.recommendationTags?.find(key=>recommendationRules[key])??fallbackRules[q.domain]??'process';
    const rule=recommendationRules[ruleKey];
    const priority:Recommendation['priority']=score<1.8&&rule.impact==='High'?'Critical':score<2.6?'High':'Medium';
    const timeframe:Recommendation['timeframe']=priority==='Critical'?'0–30 days':priority==='High'?'31–60 days':'61–90 days';
    const formatted=Array.isArray(answer.value)?answer.value.join(', '):String(answer.value);
    const withComment=answer.comment?` | Client note: ${answer.comment.slice(0,420)}`:'';
    const confidence:Recommendation['confidence']=quick?'Low':answer.evidence==='documented'||answer.evidence==='tested'?'Higher':'Moderate';
    return [{id:`rec-${q.id}`,domain:q.domain,questionId:q.id,supportingQuestionIds:[q.id], issue:q.question,
      evidence:`Response: ${formatted}${withComment}`,action:rule.action,expectedOutcome:rule.benefit,
      rootCauseHypothesis:`Possible cause to validate: the ${q.subcategory.toLowerCase()} practice may lack a consistent owner, documented method, or review cadence.`,
      impact:rule.impact,effort:rule.effort,priority,timeframe,suggestedOwner:rule.owner,successIndicator:rule.indicator,
      confidence,
      score,status:'Proposed' as const}];
  });
  // Group identical practical actions so the roadmap is not dominated by duplicates.
  // Every contributing question ID and response remains traceable.
  const grouped=new Map<string,Recommendation>();
  for(const rec of raw){
    const key=`${rec.domain}::${rec.action}`;const existing=grouped.get(key);
    if(!existing){grouped.set(key,rec);continue;}
    existing.supportingQuestionIds.push(rec.questionId);
    existing.evidence+=` | ${rec.questionId}: ${rec.evidence}`;
    if(rec.score<existing.score){existing.score=rec.score;existing.priority=rec.priority;existing.timeframe=rec.timeframe;}
    if(rec.confidence==='Low')existing.confidence='Low';
  }
  return [...grouped.values()].map(rec=>{
    const revised={...rec,...(record.recommendationEdits?.[rec.id]||{})};
    return {...revised,status:recommendationStatusLabel(revised.status)};
  })
    .sort((a,b)=>priorityValue(b.priority)-priorityValue(a.priority)||a.score-b.score||a.questionId.localeCompare(b.questionId));
}
const priorityValue=(p:Recommendation['priority'])=>({Critical:4,High:3,Medium:2,Low:1})[p];
export function summarizeOpportunity(record:AssessmentRecord):string{
  const list=getRecommendations(record);
  return list.length?`${list.length} response-linked improvement opportunities have been identified for consultant review.`:
    'No specific scored gaps were identified in the answered questions. Verify coverage and evidence before drawing conclusions.';
}
