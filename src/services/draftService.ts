import type {AssessmentRecord} from '../types/assessment';
import {getQuestions,isAnswered} from './assessmentService';

/** Only genuine, unfinished assessments may be continued by the client. */
export function getSavedDrafts(records:AssessmentRecord[]):AssessmentRecord[]{
  return records.filter(r=>r.stage==='draft'&&!r.isDemo&&getDraftSummary(r).answered>0)
    .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}

/** Derive progress from the original assessment snapshot, never today's question bank. */
export function getDraftSummary(record:AssessmentRecord){
  const questions=getQuestions(record);
  const total=questions.length;
  const answered=questions.filter(q=>isAnswered(record.answers,q.id)).length;
  const resumeIndex=record.lastQuestionId?questions.findIndex(q=>q.id===record.lastQuestionId):-1;
  const nextIndex=resumeIndex>=0?resumeIndex:questions.findIndex(q=>!isAnswered(record.answers,q.id));
  return {
    total,
    answered,
    percent:total?Math.round(answered/total*100):0,
    allAnswered:total>0&&answered===total,
    resumeQuestion:total?Math.max(0,nextIndex)+1:0
  };
}
