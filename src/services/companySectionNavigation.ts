import type {Answer,AssessmentQuestion} from '../types/assessment';
import {isAnswered,isQuestionVisible} from './assessmentService';

/** Only a completed single-choice selection advances. Other edits need time for input. */
export function shouldAdvanceCompanySection(
 responseType:AssessmentQuestion['responseType'],
 patch:Partial<Answer>
):boolean{
 return ['maturity','agreement','likelihood','yes_no_partial','single'].includes(responseType)
  &&patch.value!==undefined&&patch.value!==null&&patch.value!=='';
}

/**
 * Return the position of the next unanswered, currently visible question.
 * Wrap once so revisiting an earlier answer does not strand skipped questions.
 * Return null once every visible question has an answer (the user can submit).
 */
export function nextUnansweredCompanySectionIndex(
 snapshot:readonly AssessmentQuestion[],
 answers:Record<string,Answer>,
 currentQuestionId:string
):number|null{
 const visible=snapshot.filter(q=>isQuestionVisible(q,answers));
 const origin=visible.findIndex(q=>q.id===currentQuestionId);
 if(origin<0){
  const first=visible.findIndex(q=>!isAnswered(answers,q.id));
  return first<0?null:first;
 }
 for(let offset=1;offset<visible.length;offset++){
  const candidate=(origin+offset)%visible.length;
  if(!isAnswered(answers,visible[candidate].id))return candidate;
 }
 return null;
}
