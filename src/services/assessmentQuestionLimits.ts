import type {AssessmentQuestion} from '../types/assessment';

// Extend the existing shared scope without rewriting the app's assessment types.
// This keeps the feature compatible with earlier HR/Technical domain-label patches.
declare module '../types/assessment' {
  interface AssessmentScope {
    question_limits?: Record<string, number>;
    question_ids?: Record<string, string[]>;
  }
}

/** Absent/empty limit means all available questions in that assessment area. */
export type AssessmentQuestionLimits = Record<string,number>;
export type AssessmentQuestionIds = Record<string,string[]>;

/**
 * Space selected questions evenly across the published ordering for each area.
 * This avoids always choosing the first few questions (often all from one process).
 * The INSERT scope guard in the database uses exactly this index formula and the
 * published question_bank (position, id) order, so clients cannot choose an easier
 * subset by modifying requests. Never apply this to an existing frozen snapshot.
 */
export function selectScopedQuestions(
  bank: AssessmentQuestion[],
  selectedDomains: string[],
  limits: AssessmentQuestionLimits = {},
  explicitIds: AssessmentQuestionIds = {}
): AssessmentQuestion[] {
  const enabled = new Set(selectedDomains);
  const applicable = bank.filter(q => enabled.has(q.domain) && q.detailedAssessment);
  const byDomain = new Map<string,AssessmentQuestion[]>();
  for (const question of applicable) {
    const group = byDomain.get(question.domain) || [];
    group.push(question);
    byDomain.set(question.domain,group);
  }
  const selectedIds = new Set<string>();
  for (const [domain,questions] of byDomain) {
    if(Object.hasOwn(explicitIds,domain)){
      const ids=explicitIds[domain];
      if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||
        ids.some(id=>!questions.some(q=>q.id===id))||
        (limits[domain]!==undefined&&ids.length!==limits[domain])){
        throw new Error(`Invalid explicit question selection for ${domain}. Ask your consultant to update the assessment.`);
      }
      ids.forEach(id=>selectedIds.add(id));
      continue;
    }
    const configured = limits[domain];
    const count = configured === undefined ? questions.length : Math.min(configured,questions.length);
    if (!Number.isSafeInteger(count) || count < 1) {
      throw new Error(`Invalid number of questions configured for ${domain}. Ask your consultant to update the assessment.`);
    }
    for(let index=0;index<count;index++){
      const position=Math.floor(((index+0.5)*questions.length)/count);
      selectedIds.add(questions[position].id);
    }
  }
  const result=applicable.filter(question=>selectedIds.has(question.id));
  // Selected conditional questions need their source questions in the frozen snapshot.
  for(const question of result){
    if(Object.hasOwn(explicitIds,question.domain)&&question.conditionalRules?.some(rule=>!selectedIds.has(rule.questionId))){
      throw new Error(`Question ${question.id} requires its conditional prerequisite question. Include it or remove this question.`);
    }
  }
  return result;
}

export function configuredQuestionCount(available:number,limit:number|undefined):number {
  return limit === undefined ? available : Math.min(available,limit);
}
