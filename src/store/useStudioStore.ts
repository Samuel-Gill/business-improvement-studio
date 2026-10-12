import {create} from 'zustand';
import {makeDemoRecord} from '../data/demoData';
import {appConfig} from '../config/appConfig';
import type {Answer,AssessmentRecord,QuestionOverride} from '../types/assessment';
import {deleteRecord,loadOverrides,loadRecords,saveOverrides,saveRecord} from '../services/storageService';
interface StudioState{
  records:AssessmentRecord[]; overrides:Record<string,QuestionOverride>; hydrated:boolean; storageError?:string;
  theme:'light'|'dark'; hydrate:()=>Promise<void>; updateRecord:(record:AssessmentRecord)=>Promise<void>;
  updateAnswer:(id:string,questionId:string,answer:Answer)=>Promise<void>;
  removeRecord:(id:string)=>Promise<void>; seedDemo:()=>Promise<void>; resetDemo:()=>Promise<void>;
  saveQuestionOverride:(id:string,change:QuestionOverride)=>Promise<void>;
  importRecords:(records:AssessmentRecord[])=>Promise<void>; setTheme:(theme:'light'|'dark')=>void;
}
function initialTheme():'light'|'dark'{
  try{const saved=localStorage.getItem('studio-theme');if(saved==='light'||saved==='dark')return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  }catch{return 'light';}
}
export const useStudioStore=create<StudioState>((set,get)=>({
  records:[],overrides:{},hydrated:false,theme:initialTheme(),
  async hydrate(){try{const [records,overrides]=await Promise.all([loadRecords(),loadOverrides()]);
      set({records,overrides,hydrated:true});}catch(err){set({hydrated:true,storageError:'Local storage is unavailable. Drafts may not persist in this browser.'});}},
  async updateRecord(record){const normalized={...record,updatedAt:new Date().toISOString()};
    set(s=>({records:[normalized,...s.records.filter(r=>r.id!==normalized.id)].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))}));
    if(!appConfig.assessment.allowSaveDraft && normalized.stage==='draft')return;
    try{await saveRecord(normalized);}catch{set({storageError:'Could not save locally. Export your assessment data before closing.'});}},
  async updateAnswer(id,questionId,answer){const found=get().records.find(r=>r.id===id);if(!found)return;
    await get().updateRecord({...found,answers:{...found.answers,[questionId]:answer}});},
  async removeRecord(id){set(s=>({records:s.records.filter(r=>r.id!==id)}));try{await deleteRecord(id);}catch{set({storageError:'Could not remove the local record.'});}},
  async seedDemo(){await get().updateRecord(makeDemoRecord('quick'));await get().updateRecord(makeDemoRecord('detailed'));},
  async resetDemo(){for(const r of get().records.filter(r=>r.isDemo))await get().removeRecord(r.id);},
  async saveQuestionOverride(id,change){const overrides={...get().overrides,[id]:{...get().overrides[id],...change}};
    set({overrides});try{await saveOverrides(overrides);}catch{set({storageError:'Could not save question changes.'});}},
  async importRecords(records){for(const record of records)await get().updateRecord(record);},
  setTheme(theme){set({theme});try{localStorage.setItem('studio-theme',theme);}catch{/* ephemeral */}}
}));
