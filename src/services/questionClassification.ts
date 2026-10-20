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
  if((requireBoth||question.transformationElementId)&&!change)throw new Error('Choose a valid Transformation / Change Element.');
  return {
    ...question,
    // The text is frozen into each question snapshot, including submitted assessments.
    // Later additions to the shared option lists cannot rewrite earlier reports.
    ...(domain?{domainElementName:domain.label}:{}),
    ...(change?{transformationElementName:change.label}:{})
  };
}
