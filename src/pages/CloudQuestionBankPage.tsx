import {useEffect,useState} from 'react';
import {Check,RotateCcw,Search,Trash2} from 'lucide-react';
import {listCloudQuestions,saveCloudQuestion} from '../services/cloudService';
import {validateQuestionBank} from '../services/assessmentService';
import {useStudioStore} from '../store/useStudioStore';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import type {AssessmentQuestion} from '../types/assessment';

type Row={id:string;content:AssessmentQuestion;position:number;active:boolean};
export function CloudQuestionBankPage(){
  const [rows,setRows]=useState<Row[]>([]),[editing,setEditing]=useState<string|null>(null);
  const [draft,setDraft]=useState<AssessmentQuestion|null>(null);
  const [search,setSearch]=useState(''),[message,setMessage]=useState(''),[saving,setSaving]=useState(false);
  const refreshBank=useStudioStore(s=>s.refreshBank);
  const load=async()=>{try{setRows(await listCloudQuestions());}catch(e){setMessage(e instanceof Error?e.message:'Cannot load questions');}};
  useEffect(()=>{void load();},[]);
  const validatePublished=(items:Row[]):string[]=>{
    const active=items.filter(row=>row.active).map(row=>row.content);
    const errors=validateQuestionBank(active);
    if(!active.some(q=>q.quickAssessment))errors.push('At least one Quick Assessment question must remain published');
    if(!active.some(q=>q.detailedAssessment))errors.push('At least one Detailed Assessment question must remain published');
    return errors;
  };
  const save=async()=>{
    if(!draft)return;
    const updated=rows.map(row=>row.id===draft.id?{...row,content:draft}:row);
    const errors=validatePublished(updated);
    if(errors.length){setMessage(errors.join(' · '));return;}
    setSaving(true);
    try{await saveCloudQuestion(draft,rows.find(row=>row.id===draft.id)!.position);
      await refreshBank();await load();setEditing(null);setMessage('Question saved. Future assessments will use the updated question. Existing assessment snapshots remain unchanged.');}
    catch(e){setMessage(e instanceof Error?e.message:'Unable to save question');}
    finally{setSaving(false);}
  };
  const deactivate=async(row:Row)=>{
    const next=rows.map(item=>item.id===row.id?{...item,active:!item.active}:item);
    if(row.active){
      const related=rows.filter(item=>item.active&&item.id!==row.id&&item.content.conditionalRules?.some(rule=>rule.questionId===row.id));
      if(related.length){setMessage(`Cannot deactivate ${row.id}: dependent questions ${related.map(q=>q.id).join(', ')} still use it.`);return;}
    }
    const errors=validatePublished(next);
    if(errors.length){setMessage(errors.join(' · '));return;}
    if(row.active&&!window.confirm(`Remove ${row.id} from all future assessments? Historical results will be retained.`))return;
    setSaving(true);
    try{await saveCloudQuestion(row.content,row.position,!row.active);await refreshBank();await load();setMessage(row.active?'Question removed from future assessments.':'Question restored.');}
    catch(e){setMessage(e instanceof Error?e.message:'Question change failed');}
    finally{setSaving(false);}
  };
  return <div className="space-y-6"><PageHeading eyebrow="ADMIN / QUESTION BANK" title="Published question bank" description="Update questions and scoring settings, or retire questions from future assessments. Historical answers and reports retain their original question snapshots."/>
    <InfoBanner>Changes are saved centrally to Supabase and affect every new assessment. Only administrators can edit. Retiring a question does not delete its historical answers.</InfoBanner>
    {message&&<InfoBanner tone="warning">{message}</InfoBanner>}
    <div className="panel p-5 flex flex-wrap justify-between gap-3"><p className="font-semibold">{rows.filter(r=>r.active).length} active · {rows.filter(r=>!r.active).length} retired</p>
      <div className="relative"><Search className="absolute top-3 left-3 text-slate-400" size={17}/><input className="input pl-10" placeholder="Search questions" value={search} onChange={e=>setSearch(e.target.value)}/></div></div>
    {rows.filter(row=>`${row.id} ${row.content.question} ${row.content.subcategory}`.toLowerCase().includes(search.toLowerCase())).map(row=><div key={row.id} className={`panel p-5 ${!row.active?'opacity-70':''}`}>
      {editing===row.id&&draft?<div className="space-y-4">
        <h3 className="font-bold">Edit {row.id}</h3>
        <label className="field-label">Question text<textarea className="input min-h-24" value={draft.question} maxLength={500} onChange={e=>setDraft({...draft,question:e.target.value})}/></label>
        <label className="field-label">Description<textarea className="input min-h-20" value={draft.description||''} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
        <div className="grid sm:grid-cols-3 gap-3"><label className="field-label">Scoring weight <input className="input" type="number" step="0.1" min="0.1" max="10" value={draft.weight} onChange={e=>setDraft({...draft,weight:Number(e.target.value)})}/></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.quickAssessment} onChange={e=>setDraft({...draft,quickAssessment:e.target.checked})}/>Include in Quick</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.detailedAssessment} onChange={e=>setDraft({...draft,detailedAssessment:e.target.checked})}/>Include in Detailed</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.required} onChange={e=>setDraft({...draft,required:e.target.checked})}/>Required</label></div>
        <div className="flex flex-wrap gap-2"><button disabled={saving} className="btn-primary" onClick={()=>void save()}><Check size={16}/>Save question</button><button className="btn-secondary" onClick={()=>setEditing(null)}>Cancel</button></div>
      </div>:<div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:justify-between"><div>
        <div className="flex flex-wrap gap-2 mb-2"><span className="tiny-badge">{row.id}</span><span className="tiny-badge">{row.content.domain}</span>{!row.active&&<span className="tiny-badge">Retired</span>}</div>
        <p className="font-semibold">{row.content.question}</p><p className="muted text-xs mt-2">{row.content.subcategory} · weight {row.content.weight} · {row.content.quickAssessment?'Quick + Detailed':'Detailed'}</p></div>
        <div className="flex gap-2 shrink-0"><button className="btn-secondary" disabled={saving||!row.active} onClick={()=>{setEditing(row.id);setDraft({...row.content});setMessage('');}}>Edit</button>
          <button className="btn-ghost" disabled={saving} onClick={()=>void deactivate(row)}>{row.active?<><Trash2 size={16}/>Retire</>:<><RotateCcw size={16}/>Restore</>}</button></div></div>}
    </div>)}
  </div>;
}
