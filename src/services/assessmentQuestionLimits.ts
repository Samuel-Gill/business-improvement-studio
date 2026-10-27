import type {AssessmentQuestion} from '../types/assessment';

// Extend the existing shared scope without rewriting the app's assessment types.
// This keeps the feature compatible with earlier HR/Technical domain-label patches.
declare module '../types/assessment' {
  interface AssessmentScope {
    question_limits?: Record<string, number>;
  }
}

/** Absent/empty limit means all available questions in that assessment area. */
export type AssessmentQuestionLimits = Record<string,number>;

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
  limits: AssessmentQuestionLimits = {}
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
  return applicable.filter(question=>selectedIds.has(question.id));
}

export function configuredQuestionCount(available:number,limit:number|undefined):number {
  return limit === undefined ? available : Math.min(available,limit);
}
