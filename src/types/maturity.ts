import type {AssessmentRecord} from './assessment';
export interface MaturityAssessment {id:string;ownerId:string;accountActive:boolean;record:AssessmentRecord;}
export interface MaturityFilters {
  domain:string;domainElement:string;processCategory:string;changeElement:string;subprocess:string;dataObject:string;
  organization:string;industry:string;accountStatus:string;releaseStatus:string;from:string;to:string;
  mode:'latest'|'all';period:'month'|'quarter';
}
export const DEFAULT_MATURITY_FILTERS:MaturityFilters={domain:'',domainElement:'',processCategory:'',changeElement:'',subprocess:'',dataObject:'',organization:'',industry:'',accountStatus:'',releaseStatus:'',from:'',to:'',mode:'latest',period:'month'};
export interface MaturityMetric {score:number|null;scored:number;available:number;coverage:number;organizations:number;assessments:number;}
export interface MaturityGroup extends MaturityMetric {id:string;label:string;}
export interface OrganizationMaturity extends MaturityGroup {
  industry:string;active:boolean;assessmentIds:string[];scopeLabels:string[];questionnaireCount:number;
}
