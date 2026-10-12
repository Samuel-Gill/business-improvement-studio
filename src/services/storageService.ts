import {openDB, type DBSchema} from 'idb';
import type {AssessmentRecord,QuestionOverride} from '../types/assessment';
interface StudioDB extends DBSchema {
  assessments:{key:string;value:AssessmentRecord;indexes:{'by-updated':string}};
  settings:{key:string;value:unknown};
}
const dbPromise=()=>openDB<StudioDB>('business-improvement-studio',1,{upgrade(db){
  const assessments=db.createObjectStore('assessments',{keyPath:'id'});
  assessments.createIndex('by-updated','updatedAt');
  db.createObjectStore('settings');
}});
export async function loadRecords():Promise<AssessmentRecord[]>{return (await (await dbPromise()).getAll('assessments')).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));}
export async function saveRecord(record:AssessmentRecord):Promise<void>{await (await dbPromise()).put('assessments',record);}
export async function deleteRecord(id:string):Promise<void>{await (await dbPromise()).delete('assessments',id);}
export async function loadOverrides():Promise<Record<string,QuestionOverride>>{
  return (await (await dbPromise()).get('settings','questionOverrides')||{}) as Record<string,QuestionOverride>;
}
export async function saveOverrides(overrides:Record<string,QuestionOverride>):Promise<void>{await (await dbPromise()).put('settings',overrides,'questionOverrides');}
