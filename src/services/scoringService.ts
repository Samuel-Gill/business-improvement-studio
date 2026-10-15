import {appConfig} from '../config/appConfig';
import {type Answer,type AssessmentQuestion,type AssessmentRecord,type Domain, type DomainScore,type ScoreBand,type ScoreResult} from '../types/assessment';
import {getQuestions,isAnswered} from './assessmentService';
export const MATURITY_OPTIONS=['Not Established','Informal','Partially Implemented','Established','Optimized'];
export const AGREEMENT_OPTIONS=['Strongly Disagree','Disagree','Neutral','Agree','Strongly Agree'];
export const LIKELIHOOD_OPTIONS=['Very Unlikely','Unlikely','Neutral / Unsure','Likely','Very Likely'];
export const YESNO_OPTIONS=['No','Partially','Yes'];
export const UNCERTAIN_OPTIONS=['unknown','not_applicable'];
export const resolveChoices=(q:AssessmentQuestion):string[]=>{
  switch(q.responseType){case 'maturity':return MATURITY_OPTIONS;case 'agreement':return AGREEMENT_OPTIONS;
    case 'likelihood':return LIKELIHOOD_OPTIONS;case 'yes_no_partial':return YESNO_OPTIONS;
    default:return q.options||[];}
};
export function scoreQuestion(q:AssessmentQuestion,answer?:Answer):number|null{
  if(!answer||q.scoringRule==='informational')return null;
  const v=answer.value;
  if(v===null||v===''||v==='unknown'||v==='not_applicable'||Array.isArray(v))return null;
  let score:number|null=null;
  if(['maturity','agreement','likelihood'].includes(q.responseType)){
    const i=resolveChoices(q).indexOf(String(v));score=i<0?null:i+1;
  }else if(q.responseType==='yes_no_partial'){
    score=v==='No'?1:v==='Partially'?3:v==='Yes'?5:null;
  }else if(q.responseType==='single'&&q.optionScores){score=q.optionScores[String(v)]??null;}
  if(score!==null&&q.reverseScored)score=6-score;
  return score;
}
export const roundScore=(value:number)=>Math.round(value*100)/100;
export function scoreBand(score:number|null):ScoreBand{
  if(score===null)return {label:'Needs Improvement',color:'#7c8da2'};
  const [critical,developing,needs,established]=appConfig.assessment.scoreThresholds;
  if(score<critical)return {label:'Critical',color:'#c2414b'};
  if(score<developing)return {label:'Developing',color:'#dd833c'};
  if(score<needs)return {label:'Needs Improvement',color:'#d0a336'};
  if(score<established)return {label:'Established',color:'#2d8b9e'};
  return {label:'Optimized',color:'#238c73'};
}
function weightedScore(entries:{value:number;weight:number}[]):number|null{
  const w=entries.reduce((s,e)=>s+e.weight,0);
  return w>0?roundScore(entries.reduce((s,e)=>s+e.value*e.weight,0)/w):null;
}
export function analyzeAssessment(record:AssessmentRecord):ScoreResult{
  const visible=getQuestions(record);
  const entries=visible.map(q=>({q,s:scoreQuestion(q,record.answers[q.id])}));
  const domains:DomainScore[]=[...new Set(visible.map(q=>q.domain))].map(domain=>{
    const domainEntries=entries.filter(e=>e.q.domain===domain);
    const scored=domainEntries.filter((e):e is typeof e & {s:number}=>e.s!==null);
    const categories=[...new Set(domainEntries.map(e=>e.q.subcategory))];
    const subcategories=categories.map(name=>{
      const sub=scored.filter(e=>e.q.subcategory===name);
      return {name,score:weightedScore(sub.map(e=>({value:e.s,weight:e.q.weight})))};
    });
    return {domain, score:weightedScore(scored.map(e=>({value:e.s,weight:e.q.weight}))),
      answered:domainEntries.filter(e=>isAnswered(record.answers,e.q.id)).length,available:domainEntries.length,
      coverage:domainEntries.length?Math.round(scored.length/domainEntries.length*100):0,subcategories};
  });
  const domainWeights=appConfig.assessment.domainWeights as Record<Domain,number>;
  const overall=weightedScore(domains.filter((d):d is DomainScore & {score:number}=>d.score!==null)
    .map(d=>({value:d.score,weight:domainWeights[d.domain]??1})));
  const answered=visible.filter(q=>isAnswered(record.answers,q.id)).length;
  const riskDistribution={Critical:0,High:0,Medium:0,Low:0};
  for(const e of entries){if(e.s===null)continue;
    if(e.s<1.8)riskDistribution.Critical++;
    else if(e.s<2.6)riskDistribution.High++;
    else if(e.s<3.4)riskDistribution.Medium++;
    else riskDistribution.Low++;
  }
  const scoredCount=entries.filter(e=>e.s!==null).length;
  const withEvidence=visible.filter(q=>{const a=record.answers[q.id];return a?.evidence==='documented'||a?.evidence==='tested';}).length;
  const evidenceRatio=visible.length?withEvidence/visible.length:0;
  // Evidence grading is about supplied documentation claims only, NOT independent verification.
  const evidenceConfidence:evidenceConfidenceType = scoredCount<8||evidenceRatio<.2?'Limited':evidenceRatio<.65?'Moderate':'Stronger';
  return {overall,percent:overall===null?null:Math.round(overall/5*100),classification:scoreBand(overall),domains,
    completion:visible.length?Math.round(answered/visible.length*100):0,
    answered,unanswered:visible.length-answered,total:visible.length,scoredCount,evidenceConfidence,riskDistribution,
    highRisk:domains.filter(d=>d.score!==null&&d.score<3).map(d=>d.domain),
    strongDomains:domains.filter(d=>d.score!==null&&d.score>=3.4).map(d=>d.domain)};
}
type evidenceConfidenceType = ScoreResult['evidenceConfidence'];
