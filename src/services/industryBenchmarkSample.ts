import seed from '../data/industryBenchmarkSample.json';
import {MATURITY_OPTIONS} from './scoringService';
import type {AssessmentQuestion,AssessmentRecord,Answers} from '../types/assessment';
import type {MaturityAssessment} from '../types/maturity';

/** Bundled, deterministic fixtures. No network/API/storage calls and no real organization data. */
export const INDUSTRY_SAMPLE_ORGANIZATIONS=seed.industries.reduce((total,industry)=>total+industry.organizations.length,0);
export const INDUSTRY_SAMPLE_ASSESSMENTS=INDUSTRY_SAMPLE_ORGANIZATIONS*seed.dates.length;
export const SAMPLE_DEFAULT_INDUSTRY=seed.industries[0].name;
export const SAMPLE_DEFAULT_OWNER='demo-manufacturing-01';

const questions:AssessmentQuestion[]=seed.questions.map(q=>({
  id:q.id,domain:q.domain,subcategory:q.processName,question:q.question,responseType:'maturity',weight:q.weight,
  quickAssessment:false,detailedAssessment:true,required:true,allowComments:true,
  domainElementId:q.element,domainElementName:q.elementName,
  processCategoryId:q.process,processCategoryName:q.processName,
  scoringRule:'standard'
}));
const domainNames=Object.fromEntries(seed.questions.map(q=>[q.domain,q.domainName]));
const bounded=(score:number)=>Math.max(1,Math.min(5,Math.round(score)));

/** The returned records exist only in page memory. They are never merged with live Supabase records. */
export function createIndustryBenchmarkSample():MaturityAssessment[]{
  const entries:MaturityAssessment[]=[];
  for(const [industryIndex,industry] of seed.industries.entries()){
    for(const [organizationIndex,organization] of industry.organizations.entries()){
      const ownerId=`demo-${industryIndex===0?'manufacturing':industryIndex===1?'healthcare':'retail'}-${String(organizationIndex+1).padStart(2,'0')}`;
      for(const [periodIndex,day] of seed.dates.entries()){
        const submittedAt=`${day}T12:00:00.000Z`;
        const answers:Answers={};
        for(const [questionIndex,question] of seed.questions.entries()){
          // Plausible but invented variation across owners, processes, and periods.
          // Missing or unknown values exercise score coverage without becoming zeros.
          if((organizationIndex*7+periodIndex*3+questionIndex)%29===0)continue;
          const offset=((organizationIndex*3+periodIndex+questionIndex*2)%5-2)*0.15;
          const result=bounded(industry.base+organization.shift+(periodIndex-2)*0.34+question.bias+offset);
          answers[question.id]={value:(organizationIndex+periodIndex+questionIndex)%41===0?'unknown':MATURITY_OPTIONS[result-1],updatedAt:submittedAt};
        }
        const id=`${ownerId}-${day}`;
        const record:AssessmentRecord={
          id,type:'detailed',stage:'submitted',reviewStatus:'ready',emailStatus:'not_sent',
          company:{organizationName:organization.name,industry:industry.name,contactPerson:'Demo Contact',contactEmail:'demo@example.invalid',assessmentType:'detailed',consent:true},
          questionBankVersion:'synthetic-industry-demo-v1',questionSnapshot:questions,answers,
          domainNames,createdAt:submittedAt,updatedAt:submittedAt,submittedAt
        };
        // Intentional: these isolated memory-only objects mimic released cloud snapshots
        // to pass the existing read-only benchmarking filters. They are never persisted.
        entries.push({id,ownerId,accountActive:true,record});
      }
    }
  }
  return entries;
}
