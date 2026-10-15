import {create} from 'zustand';
import {makeDemoRecord} from '../data/demoData';
import {appConfig} from '../config/appConfig';
import type {Answer,AssessmentQuestion,AssessmentRecord,CompanyInfo,QuestionOverride,AssessmentDomainOption,ProcessTypeOption,ProcessOption} from '../types/assessment';
import {assessmentQuestions} from '../data/assessmentQuestions';
import {DEFAULT_DOMAINS,DEFAULT_PROCESS_TYPES,DEFAULT_PROCESSES} from '../data/processCatalog';
import {backendEnabled} from '../services/supabaseClient';
import {readCloudAssessments,readCloudBank,writeCloudAssessment,finalizeCloudAssessment,removeCloudAssessment,readOrganizationProfile,writeOrganizationProfile,readAssessmentDomains,readProcessTypes,readProcessCatalog,readAssignedDomains} from '../services/cloudService';
import {deleteRecord,loadOverrides,loadRecords,saveOverrides,saveRecord} from '../services/storageService';
interface StudioState{
  domains:AssessmentDomainOption[]; processTypes:ProcessTypeOption[]; processes:ProcessOption[]; assignedDomains:string[];
  organizationProfile:CompanyInfo|null; profileError?:string; saveOrganizationProfile:(profile:CompanyInfo)=>Promise<void>; refreshAssessments:()=>Promise<void>; savePendingDrafts:()=>Promise<void>;
  records:AssessmentRecord[]; overrides:Record<string,QuestionOverride>; bank:AssessmentQuestion[]; activeUserId:string|null; hydrated:boolean; storageError?:string;
  theme:'light'|'dark'; hydrate:(userId?:string)=>Promise<void>; clearSession:()=>void; updateRecord:(record:AssessmentRecord)=>Promise<void>;
  submitAssessment:(id:string)=>Promise<AssessmentRecord>;
  updateAnswer:(id:string,questionId:string,answer:Answer)=>Promise<void>;
  rememberQuestionPosition:(id:string,questionId:string)=>Promise<void>;
  removeRecord:(id:string)=>Promise<void>; seedDemo:()=>Promise<void>; resetDemo:()=>Promise<void>;
  saveQuestionOverride:(id:string,change:QuestionOverride)=>Promise<void>;
  importRecords:(records:AssessmentRecord[])=>Promise<void>; setTheme:(theme:'light'|'dark')=>void;
  refreshBank:()=>Promise<void>;
}
function initialTheme():'light'|'dark'{
  try{const saved=localStorage.getItem('studio-theme');if(saved==='light'||saved==='dark')return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  }catch{return 'light';}
}
let hydrationRevision=0;
let cloudSaveQueue:Promise<void>=Promise.resolve();
let localSaveQueue:Promise<void>=Promise.resolve();
const queuedDrafts=new Map<string,{record:AssessmentRecord;userId:string}>();
let draftTimer:ReturnType<typeof setTimeout>|null=null;
function enqueueCloudSave(record:AssessmentRecord,userId:string):Promise<void>{
  const task=cloudSaveQueue.catch(()=>{}).then(()=>writeCloudAssessment(record,userId));
  cloudSaveQueue=task;
  return task;
}
async function flushCloudDrafts():Promise<void>{
  if(draftTimer)clearTimeout(draftTimer);
  draftTimer=null;
  const pending=[...queuedDrafts.entries()];
  for(const [id,item] of pending){
    await enqueueCloudSave(item.record,item.userId);
    // Retain a newer edit queued while this request was in flight.
    if(queuedDrafts.get(id)===item)queuedDrafts.delete(id);
  }
}

export const useStudioStore=create<StudioState>((set,get)=>({
  organizationProfile:null,domains:DEFAULT_DOMAINS,processTypes:DEFAULT_PROCESS_TYPES,processes:DEFAULT_PROCESSES,assignedDomains:DEFAULT_DOMAINS.map(d=>d.id),records:[],overrides:{},bank:assessmentQuestions,activeUserId:null,hydrated:false,theme:initialTheme(),
  clearSession(){
    hydrationRevision++;
    if(backendEnabled){queuedDrafts.clear();if(draftTimer)clearTimeout(draftTimer);draftTimer=null;
      set({records:[],organizationProfile:null,profileError:undefined,bank:assessmentQuestions,domains:DEFAULT_DOMAINS,processTypes:DEFAULT_PROCESS_TYPES,processes:DEFAULT_PROCESSES,assignedDomains:DEFAULT_DOMAINS.map(d=>d.id),overrides:{},activeUserId:null,hydrated:false,storageError:undefined});}
  },
  async hydrate(userId){
    const revision=++hydrationRevision;
    set({hydrated:false,storageError:undefined,profileError:undefined,organizationProfile:null,activeUserId:null});
    if(backendEnabled){
      try{const [records,bank,organizationProfile,domains,processTypes,processes]=await Promise.all([
        readCloudAssessments(),readCloudBank(),readOrganizationProfile(),readAssessmentDomains(),readProcessTypes(),readProcessCatalog()]);
        const assignedDomains=await readAssignedDomains(userId||'',domains.filter(d=>d.active).map(d=>d.id));
        if(revision!==hydrationRevision)return;
        set({records,bank,organizationProfile,domains,processTypes,processes,assignedDomains,overrides:{},activeUserId:userId||null,hydrated:true});}
      catch(err){if(revision!==hydrationRevision)return;set({records:[],activeUserId:userId||null,hydrated:true,profileError:'Secure organization profile could not be loaded. Please retry.',storageError:`Cannot load secure cloud data: ${err instanceof Error?err.message:'Check your connection and Supabase setup'}. No local fallback is used.`});}
      return;
    }
    try{const [records,overrides]=await Promise.all([loadRecords(),loadOverrides()]);
      if(revision!==hydrationRevision)return;
      set({records,overrides,bank:assessmentQuestions,domains:DEFAULT_DOMAINS,processTypes:DEFAULT_PROCESS_TYPES,processes:DEFAULT_PROCESSES,assignedDomains:DEFAULT_DOMAINS.map(d=>d.id),hydrated:true});}
    catch{if(revision!==hydrationRevision)return;set({hydrated:true,storageError:'Local storage is unavailable. Drafts may not persist in this browser.'});}
  },
  async saveOrganizationProfile(profile){
    if(!backendEnabled)throw new Error('Organization profiles require Supabase.');
    try{await writeOrganizationProfile(profile);set({organizationProfile:profile,profileError:undefined});}
    catch(e){const message=e instanceof Error?e.message:'Unable to save organization profile';set({profileError:message});throw e;}
  },
  async savePendingDrafts(){
    try{
      if(backendEnabled){
        await flushCloudDrafts();
        await cloudSaveQueue;
      }else{
        await localSaveQueue; // Also wait for an IndexedDB save still in flight.
      }
      set({storageError:undefined});
    }catch(err){
      set({storageError:`Could not save your latest assessment progress: ${err instanceof Error?err.message:'Connection error'}. Stay on this page and retry the logo before leaving.`});
      throw err;
    }
  },
  async refreshAssessments(){
    if(!backendEnabled)return;
    try{const records=await readCloudAssessments();set({records,storageError:undefined});}
    catch(e){set({storageError:`Cannot refresh assessments: ${e instanceof Error?e.message:'Connection error'}`});throw e;}
  },
  async updateRecord(record){
    const previous=get().records.find(r=>r.id===record.id);
    const normalized={...record,updatedAt:new Date().toISOString()};
    // Update immediately to keep typing and question navigation responsive.
    set(s=>({records:[normalized,...s.records.filter(r=>r.id!==normalized.id)].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))}));
    if(backendEnabled){
      if(record.isDemo||previous?.stage==='submitted')return;
      // Serialize writes so slower network responses cannot overwrite later answers.
      const userId=get().activeUserId;
      if(!userId)throw new Error('No authenticated account is available for cloud saving.');
      try{await flushCloudDrafts();await enqueueCloudSave(normalized,userId);set({storageError:undefined});}
      catch(err){
        // A failed submission must not appear completed when the server did not accept it.
        set(state=>({records:state.records.find(r=>r.id===normalized.id)===normalized
          ? (previous?[previous,...state.records.filter(r=>r.id!==normalized.id)]:state.records.filter(r=>r.id!==normalized.id))
          : state.records,
          storageError:`Cloud save failed: ${err instanceof Error?err.message:'Connection error'}. Your edits are not confirmed on the server. Retry before leaving.`}));
        throw err;
      }
      return;
    }
    if(!appConfig.assessment.allowSaveDraft && normalized.stage==='draft')return;
    const task=localSaveQueue.catch(()=>{}).then(()=>saveRecord(normalized));
    localSaveQueue=task;
    try{await task;}catch{set({storageError:'Could not save locally. Export your assessment data before closing.'});}
  },
  async submitAssessment(id){
    const current=get().records.find(r=>r.id===id);
    if(!current||current.stage!=='draft')throw new Error('This assessment is no longer an editable draft. Refresh Saved assessments.');
    if(backendEnabled&&!current.isDemo){
      const userId=get().activeUserId;
      if(!userId)throw new Error('Your session is unavailable. Sign in again before submitting.');
      try{
        // Finish all autosaves first. A late draft request must never overwrite submission.
        await flushCloudDrafts();
        await cloudSaveQueue;
        const latest=get().records.find(r=>r.id===id);
        if(!latest||latest.stage!=='draft')throw new Error('This assessment is no longer an editable draft. Refresh Saved assessments.');
        const timestamp=new Date().toISOString();
        const submitted:AssessmentRecord={...latest,stage:'submitted',submittedAt:timestamp,updatedAt:timestamp,emailStatus:'not_sent'};
        // Do not optimistically change stage. The database must accept submission first.
        await finalizeCloudAssessment(submitted,userId);
        set(state=>({records:state.records.map(r=>r.id===id?submitted:r),storageError:undefined}));
        return submitted;
      }catch(error){
        const reason=error instanceof Error?error.message:'Supabase declined the submission';
        set({storageError:`Submission not yet saved: ${reason}. Your assessment is still a draft.`});
        throw error;
      }
    }
    const timestamp=new Date().toISOString();
    const submitted:AssessmentRecord={...current,stage:'submitted',submittedAt:timestamp,updatedAt:timestamp,emailStatus:'not_sent'};
    await get().updateRecord(submitted);
    return submitted;
  },
  async updateAnswer(id,questionId,answer){
    const found=get().records.find(r=>r.id===id);if(!found)return;
    const updated={...found,updatedAt:new Date().toISOString(),answers:{...found.answers,[questionId]:answer}};
    if(!backendEnabled||found.isDemo)return get().updateRecord(updated);
    const userId=get().activeUserId;
    if(!userId)throw new Error('Sign in before saving.');
    set(s=>({records:[updated,...s.records.filter(r=>r.id!==id)].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))}));
    queuedDrafts.set(id,{record:updated,userId});
    if(draftTimer)clearTimeout(draftTimer);
    draftTimer=setTimeout(()=>{void flushCloudDrafts().catch(err=>set({storageError:`Cloud save failed: ${err instanceof Error?err.message:'Connection error'}. Answers are not yet confirmed in the cloud.`}));},600);
  },
  async rememberQuestionPosition(id,questionId){
    const record=get().records.find(r=>r.id===id);
    if(!record||record.stage!=='draft'||record.lastQuestionId===questionId)return;
    const updated={...record,lastQuestionId:questionId,updatedAt:new Date().toISOString()};
    if(!backendEnabled||record.isDemo){await get().updateRecord(updated);return;}
    const userId=get().activeUserId;if(!userId)throw new Error('Sign in before saving your position.');
    set(s=>({records:[updated,...s.records.filter(r=>r.id!==id)].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))}));
    queuedDrafts.set(id,{record:updated,userId});
    if(draftTimer)clearTimeout(draftTimer);
    draftTimer=setTimeout(()=>{void flushCloudDrafts().catch(err=>set({storageError:`Cloud save failed: ${err instanceof Error?err.message:'Connection error'}. Your last question position is not confirmed.`}));},600);
  },
  async removeRecord(id){
    if(backendEnabled){await removeCloudAssessment(id);set(s=>({records:s.records.filter(r=>r.id!==id)}));return;}
    set(s=>({records:s.records.filter(r=>r.id!==id)}));try{await deleteRecord(id);}catch{set({storageError:'Could not remove the local record.'});}
  },
  async seedDemo(){await get().updateRecord(makeDemoRecord('quick'));await get().updateRecord(makeDemoRecord('detailed'));},
  async resetDemo(){for(const r of get().records.filter(r=>r.isDemo))await get().removeRecord(r.id);},
  async saveQuestionOverride(id,change){if(backendEnabled)throw new Error('Use the administrator question editor for cloud updates.');const overrides={...get().overrides,[id]:{...get().overrides[id],...change}};
    set({overrides});try{await saveOverrides(overrides);}catch{set({storageError:'Could not save question changes.'});}},
  async importRecords(records){for(const record of records)await get().updateRecord(record);},
  async refreshBank(){if(backendEnabled){const [bank,domains,processTypes,processes]=await Promise.all([readCloudBank(),readAssessmentDomains(),readProcessTypes(),readProcessCatalog()]);set({bank,domains,processTypes,processes});}},
  setTheme(theme){set({theme});try{localStorage.setItem('studio-theme',theme);}catch{/* ephemeral */}}
}));
