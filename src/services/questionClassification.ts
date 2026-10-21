import type {AssessmentQuestion, QuestionClassificationOption} from '../types/assessment';

/** Global reusable classifications: every assessment domain can select from both lists. */
export type QuestionElementKind = QuestionClassificationOption['kind'];

export function optionsForKind(options:QuestionClassificationOption[],kind:QuestionElementKind){
  return options.filter(option=>option.kind===kind);
}

/** Legacy questions intentionally remain valid without these newer fields. */
export function applyQuestionClassification(
  question:AssessmentQuestion,
  options:QuestionClassificationOption[],
  requireBoth:boolean
):AssessmentQuestion{
  const domain=options.find(option=>option.kind==='domain_element'&&option.id===question.domainElementId);
  const change=options.find(option=>option.kind==='change_element'&&option.id===question.transformationElementId);
  if((requireBoth||question.domainElementId)&&!domain)throw new Error('Choose a valid Domain Element.');
  // POPIT is intentionally optional. Never infer a POPIT value from Domain Element.
  if(question.transformationElementId&&!change)throw new Error('Choose a valid Transformation / Change Element.');
  return {
    ...question,
    // Freeze the selected labels in new question snapshots without inventing POPIT.
    ...(domain?{domainElementName:domain.label}:{}),
    transformationElementId:change?.id,
    transformationElementName:change?.label
  };
}
