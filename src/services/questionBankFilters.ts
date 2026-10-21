import type {
  AssessmentDomainOption, AssessmentQuestion, MasterDataObjectOption, ProcessOption,
  QuestionClassificationOption
} from '../types/assessment';

export interface QuestionBankRow {id:string;content:AssessmentQuestion;position:number;active:boolean;}
export interface QuestionBankFilterState {
  search:string;
  domain:string;
  domainElement:string;
  category:string;
  dataObject:string;
  activity?:string;
  popit:string;
  status:'all'|'active'|'retired'|'review';
}
export interface QuestionBankFilterOption {value:string;label:string;}
export const UNCLASSIFIED_FILTER='__unclassified__';

/** Keep old questions searchable even when their newer classification IDs are absent. */
function classificationKey(id?:string,name?:string){
  return id || (name?.trim()?`name:${name.trim().toLocaleLowerCase()}`:UNCLASSIFIED_FILTER);
}
export function domainElementKey(question:AssessmentQuestion){
  return classificationKey(question.domainElementId,question.domainElementName);
}
export function popitKey(question:AssessmentQuestion){
  return classificationKey(question.transformationElementId,question.transformationElementName);
}
export function categoryKey(question:AssessmentQuestion){
  return question.processCategoryId || (question.subcategory?.trim()?`legacy:${question.subcategory.trim().toLocaleLowerCase()}`:UNCLASSIFIED_FILTER);
}
export function dataObjectKey(question:AssessmentQuestion){
  return question.dataObjectId || (question.dataObjectName?.trim()?`name:${question.dataObjectName.trim().toLocaleLowerCase()}`:UNCLASSIFIED_FILTER);
}
function orderedOptions(entries:Iterable<QuestionBankFilterOption>){
  const distinct=new Map<string,string>();
  for(const entry of entries)if(!distinct.has(entry.value))distinct.set(entry.value,entry.label);
  return [...distinct].map(([value,label])=>({value,label})).sort((a,b)=>a.label.localeCompare(b.label));
}

export function getQuestionBankFilterOptions(
  rows:QuestionBankRow[],filters:Pick<QuestionBankFilterState,'domain'|'domainElement'|'category'>,
  classificationOptions:QuestionClassificationOption[],processes:ProcessOption[],objects:MasterDataObjectOption[]
){
  const scoped=rows.filter(row=>!filters.domain||row.content.domain===filters.domain);
  const optionsFor=(kind:QuestionClassificationOption['kind'],key:(q:AssessmentQuestion)=>string,name:(q:AssessmentQuestion)=>string|undefined)=>{
    const configured=classificationOptions.filter(option=>option.kind===kind).map(option=>({value:option.id,label:option.label}));
    const observed=scoped.map(row=>({value:key(row.content),label:name(row.content)||'Not assigned'}));
    return orderedOptions([...configured,...observed]);
  };
  const domainElements=optionsFor('domain_element',domainElementKey,q=>q.domainElementName);
  const elementsScoped=scoped.filter(row=>!filters.domainElement||domainElementKey(row.content)===filters.domainElement);
  const categories=orderedOptions(elementsScoped.map(row=>{
    const q=row.content;
    return {value:categoryKey(q),label:processes.find(p=>p.id===q.processCategoryId)?.name||q.processCategoryName||q.subcategory||'Unclassified'};
  }));
  const categoryScoped=elementsScoped.filter(row=>!filters.category||categoryKey(row.content)===filters.category);
  const catalogObjects=objects.filter(object=>(!filters.domain||object.domain_id===filters.domain)
    && (!filters.category||object.category_id===filters.category));
  const dataObjects=orderedOptions([
    ...catalogObjects.map(object=>({value:object.id,label:object.name})),
    ...categoryScoped.filter(row=>row.content.dataObjectId||row.content.dataObjectName)
      .map(row=>({value:dataObjectKey(row.content),label:row.content.dataObjectName||'Unclassified'}))
  ]);
  const activities=orderedOptions(categoryScoped.filter(row=>row.content.subprocessId)
    .map(row=>({value:row.content.subprocessId!,label:row.content.subprocessName
      ||processes.find(p=>p.id===row.content.subprocessId)?.name||row.content.subprocessId!})));
  const popit=optionsFor('change_element',popitKey,q=>q.transformationElementName);
  return {domainElements,categories,dataObjects,activities,popit};
}

export function filterQuestionBank(
  rows:QuestionBankRow[],filters:QuestionBankFilterState,
  domains:AssessmentDomainOption[],processes:ProcessOption[]
){
  const needle=filters.search.trim().toLocaleLowerCase();
  return rows.filter(row=>{
    const q=row.content;
    if(domains.find(d=>d.id===q.domain)?.active===false && filters.status!=='retired')return false;
    if(filters.status==='active'&&!row.active)return false;
    if(filters.status==='retired'&&row.active)return false;
    if(filters.status==='review'&&!q.classificationNeedsReview)return false;
    if(filters.domain&&q.domain!==filters.domain)return false;
    if(filters.domainElement&&domainElementKey(q)!==filters.domainElement)return false;
    if(filters.category&&categoryKey(q)!==filters.category)return false;
    if(filters.dataObject&&dataObjectKey(q)!==filters.dataObject)return false;
    if(filters.activity&&q.subprocessId!==filters.activity)return false;
    if(filters.popit&&popitKey(q)!==filters.popit)return false;
    if(!needle)return true;
    const haystack=[row.id,q.question,q.subcategory,q.processCategoryId,q.processCategoryName,
      processes.find(p=>p.id===q.processCategoryId)?.name,q.domainElementName,
      q.dataObjectId,q.dataObjectName,q.subprocessId,q.subprocessName,q.transformationElementName,
      domains.find(d=>d.id===q.domain)?.label].filter(Boolean).join(' ').toLocaleLowerCase();
    return haystack.includes(needle);
  });
}
