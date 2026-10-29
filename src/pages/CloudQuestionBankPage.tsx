import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Archive,Check,ChevronDown,Plus,RotateCcw,Search,Trash2,Eye, X} from 'lucide-react';
import {listCloudQuestions,saveCloudQuestion,insertCloudQuestion,upsertAssessmentDomain,upsertProcessType,upsertProcess,setCloudAssessmentDomainArchived,deleteCloudArchivedAssessmentDomain,readQuestionClassificationOptions,insertQuestionClassificationOption,readMasterDataObjects,insertMasterDataObject} from '../services/cloudService';
import {validateQuestionBank} from '../services/assessmentService';
import {useStudioStore} from '../store/useStudioStore';
import {processContext} from '../data/processCatalog';
import {applyQuestionClassification,optionsForKind} from '../services/questionClassification';
import {filterQuestionBank,getQuestionBankFilterOptions} from '../services/questionBankFilters';
import {getEditorProcessOptions,defaultProcessType} from '../services/editorProcessOptions';
import {ResponseMeasurementField} from '../components/assessment/ResponseMeasurementField';
import {PageHeading,InfoBanner} from '../components/ui/Elements';
import {AssessmentAreaExplanation} from '../components/assessment/AssessmentAreaExplanation';
import {getAssessmentAreaDefinition} from '../data/assessmentAreaDefinitions';
import type {AssessmentQuestion,ResponseType,AssessmentDomainOption,ProcessOption,ProcessTypeOption,QuestionClassificationOption,MasterDataObjectOption} from '../types/assessment';

type Row={id:string;content:AssessmentQuestion;position:number;active:boolean};
type NewCategory='domain'|'type'|'process'|'subprocess'|'domainElement'|'changeElement'|'dataObject';
// Existing legacy formats remain readable, but new questions use maturity exclusively.
const slug=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,42);
const NEW:AssessmentQuestion={id:'',domain:'legal',subcategory:'General',question:'',responseType:'maturity',weight:1,quickAssessment:false,detailedAssessment:true,required:true,allowComments:true,notApplicableAllowed:true,scoringRule:'standard'};
export function CloudQuestionBankPage(){
  const [rows,setRows]=useState<Row[]>([]),[editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState<AssessmentQuestion|null>(null),[position,setPosition]=useState(0),[scoreJson,setScoreJson]=useState('{}');
  const [search,setSearch]=useState(''),[domainFilter,setDomainFilter]=useState(''),[elementFilter,setElementFilter]=useState(''),
    [categoryFilter,setCategoryFilter]=useState(''),[objectFilter,setObjectFilter]=useState(''),[activityFilter,setActivityFilter]=useState(''),[popitFilter,setPopitFilter]=useState(''),
    [stateFilter,setStateFilter]=useState<'all'|'active'|'retired'|'review'>('all');
  const [message,setMessage]=useState(''),[saving,setSaving]=useState(false),[preview,setPreview]=useState(false);
  const editorRef=useRef<HTMLElement|null>(null);
  const [editorScrollRequest,setEditorScrollRequest]=useState(0);
  const [showSharedProcesses,setShowSharedProcesses]=useState(false);
  const [classificationOptions,setClassificationOptions]=useState<QuestionClassificationOption[]>([]),[classificationReady,setClassificationReady]=useState(false);
  const [masterDataObjects,setMasterDataObjects]=useState<MasterDataObjectOption[]>([]),[masterDataReady,setMasterDataReady]=useState(false);
  const [addCategory,setAddCategory]=useState<NewCategory|null>(null),[categoryName,setCategoryName]=useState(''),[categoryDesc,setCategoryDesc]=useState(''),[categoryExample,setCategoryExample]=useState('');
  const domains=useStudioStore(s=>s.domains),processTypes=useStudioStore(s=>s.processTypes),processes=useStudioStore(s=>s.processes),refreshBank=useStudioStore(s=>s.refreshBank);
  const load=async()=>{
    try{setMasterDataObjects(await readMasterDataObjects());setMasterDataReady(true);}
    catch(e){setMasterDataReady(false);setMessage(`Data Object catalog unavailable. Apply the Master Data migration, then refresh. ${e instanceof Error?e.message:''}`);}
    try{setRows(await listCloudQuestions());}catch(e){setMessage(e instanceof Error?e.message:'Cannot load questions');}
    try{setClassificationOptions(await readQuestionClassificationOptions());setClassificationReady(true);}
    catch(e){setClassificationReady(false);setMessage(`Cannot load classification options. Apply the new Supabase migration, then refresh this page. ${e instanceof Error?e.message:''}`);}
  };
  useEffect(()=>{void load();},[]);
  useLayoutEffect(()=>{
    if(!editorScrollRequest)return;
    editorRef.current?.scrollIntoView({
      behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',
      block:'start'
    });
  },[editorScrollRequest]);
  const active=rows.filter(r=>r.active);
  const currentDomains=domains.filter(domain=>domain.active);
  const archivedDomains=domains.filter(domain=>!domain.active);
  // Permanent deletion is not allowed for the remaining four original core domains.
  const canPermanentlyDeleteAssessmentArea=(id:string)=>
    id==='operations'||!['legal','finance','hr','technology'].includes(id);
  const validatePublished=(items:Row[])=>{
    const published=items.filter(row=>row.active).map(row=>row.content);
    const errors=validateQuestionBank(published);
    if(!published.some(q=>q.detailedAssessment))errors.push('At least one Business Assessment question must remain active');
    return errors;
  };
  const edit=(row?:Row)=>{setShowSharedProcesses(false);setScoreJson(JSON.stringify(row?.content.optionScores||{},null,2));setPosition(row?.position??Math.max(-1,...rows.map(r=>r.position))+1);setEditing(row?.id||'__new__');setDraft(row?{...row.content}:{...NEW,processTypeId:defaultProcessType(NEW.domain),id:`Q-${crypto.randomUUID().slice(0,8).toUpperCase()}`});setPreview(false);setMessage('');setEditorScrollRequest(count=>count+1);};
  const save=async()=>{
    if(!draft)return;
    if(!classificationReady){setMessage('Classification options are not loaded. Apply the new migration and refresh the page.');return;}
    let candidate:AssessmentQuestion;
    try{candidate=applyQuestionClassification(draft,classificationOptions,editing==='__new__');}
    catch(e){setMessage(e instanceof Error?e.message:'Select a valid Domain Element and, if provided, POPIT.');return;}
    if(draft.responseType==='single'&&draft.scoringRule!=='informational'){
      try{const optionScores=JSON.parse(scoreJson) as Record<string,number>;
        if(!optionScores||typeof optionScores!=='object'||Array.isArray(optionScores))throw new Error();
        candidate={...candidate,optionScores};
      }catch{setMessage('Enter a valid JSON object mapping each response choice to a score from 1 to 5.');return;}
    }
    if(!draft.domain||!domains.some(d=>d.id===draft.domain&&d.active)){setMessage('Select an active assessment domain.');return;}
    const category=processes.find(p=>p.id===draft.processCategoryId);
    const isMasterData=draft.domainElementId==='master-data';
    const requireDataObject=['finance','sales-distribution','materials-management'].includes(draft.domain)&&editing==='__new__';
    if(isMasterData){
      if((requireDataObject||draft.dataObjectId)&&!masterDataReady){
        setMessage('Load the Data Object catalog before saving Master Data questions.');return;
      }
      if(requireDataObject||draft.dataObjectId){
        const object=masterDataObjects.find(o=>o.id===draft.dataObjectId);
        if(!object||object.domain_id!==draft.domain||object.category_id!==draft.processCategoryId){
          setMessage('Choose a Data Object belonging to the selected Master Data Area.');return;
        }
        candidate={...candidate,dataObjectName:object.name};
      }
    }else{
      candidate={...candidate,dataObjectId:undefined,dataObjectName:undefined};
    }
    // Process type is a legacy relationship required by the existing process catalog.
    // It is inferred when selecting a category, not a competing top-level classification.
    if(!draft.processTypeId||!processTypes.some(t=>t.id===draft.processTypeId)){setMessage('Select a valid Business Process or configure a process type under Advanced process mapping.');return;}
    if(!category||category.parent_id||category.type_id!==draft.processTypeId){setMessage('Choose a Business Process within the selected process type.');return;}
    if(draft.subprocessId&&!processes.some(p=>p.id===draft.subprocessId&&p.parent_id===category?.id)){setMessage('Select a subprocess within the selected category.');return;}
    candidate={...candidate,processCategoryName:category.name,subprocessName:processes.find(p=>p.id===draft.subprocessId)?.name};
    const next=editing==='__new__'?[...rows,{id:draft.id,content:candidate,position,active:true}]:rows.map(r=>r.id===draft.id?{...r,content:candidate,position}:r);
    const errors=validatePublished(next);
    if(errors.length){setMessage(errors.join(' · '));return;}
    if(rows.some(r=>r.id===draft.id&&editing==='__new__')){setMessage('A question with this ID already exists.');return;}
    setSaving(true);
    try{
      if(editing==='__new__')await insertCloudQuestion(candidate,position);
      else await saveCloudQuestion(candidate,position);
      await refreshBank();await load();setEditing(null);setDraft(null);
      setMessage('Saved. Changes apply to new assessments only; historical question snapshots are preserved.');
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to save question');}finally{setSaving(false);}
  };
  const deactivate=async(row:Row)=>{
    const next=rows.map(item=>item.id===row.id?{...item,active:!item.active}:item);
    if(row.active&&rows.some(item=>item.active&&item.id!==row.id&&item.content.conditionalRules?.some(r=>r.questionId===row.id))){setMessage('This question is used by a conditional question. Remove the dependency first.');return;}
    const errors=validatePublished(next);if(errors.length){setMessage(errors.join(' · '));return;}
    if(row.active&&!window.confirm(`Retire ${row.id} from all new assessments? Existing assessments stay unchanged.`))return;
    setSaving(true);try{await saveCloudQuestion(row.content,row.position,!row.active);await refreshBank();await load();setMessage(row.active?'Question retired.':'Question restored.');}
    catch(e){setMessage(e instanceof Error?e.message:'Question update failed');}finally{setSaving(false);}
  };
  const changeDomainStatus=async(domain:AssessmentDomainOption)=>{
    if(saving)return;
    const archive=domain.active;
    if(archive&&!window.confirm(`Archive “${domain.label}”? This retires its questions, removes it from future client assignments and adjusts unfinished multi-area drafts. Submitted assessments and reports remain unchanged. This cannot be undone for removed draft answers.`))return;
    if(!archive&&!window.confirm(`Restore “${domain.label}” as an assessment area? Its retired questions and previous client assignments will NOT automatically be restored.`))return;
    setSaving(true);setMessage('');
    try{
      await setCloudAssessmentDomainArchived(domain.id,archive);
      await refreshBank();await load();
      setMessage(archive?`“${domain.label}” archived. Historical reports were preserved.`:`“${domain.label}” restored. Review its retired questions before reassigning clients.`);
      if(domainFilter===domain.id)setDomainFilter('');
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to change assessment area status.');}
    finally{setSaving(false);}
  };
  const deleteArchivedDomain=async(domain:AssessmentDomainOption)=>{
    if(domain.active||!canPermanentlyDeleteAssessmentArea(domain.id)||saving)return;
    const confirmation=window.prompt(
      `PERMANENTLY delete “${domain.label}”?\n\nThis permanently deletes the archived area, all of its retired question-bank entries, and its Data Objects. The change cannot be undone. Historical assessment snapshots, answers and reports remain, but you will no longer be able to restore these bank entries. Shared process categories are not removed.\n\nType ${domain.label} to confirm:`
    );
    if(confirmation!==domain.label)return;
    setSaving(true);setMessage('');
    try{
      const deleted=await deleteCloudArchivedAssessmentDomain(domain.id);
      await refreshBank();await load();
      if(domainFilter===domain.id)setDomainFilter('');
      if(draft?.domain===domain.id){setEditing(null);setDraft(null);setAddCategory(null);}
      setMessage(`“${domain.label}” permanently deleted (${deleted.deletedQuestions} retired questions, ${deleted.deletedDataObjects} Data Objects). Historical assessment records remain intact.`);
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to delete archived assessment area.');}
    finally{setSaving(false);}
  };
  const addTaxonomy=async()=>{
    if(!addCategory||!categoryName.trim()){setMessage('Enter a category name.');return;}
    if(!draft){setMessage('Open a question before creating categories.');return;}
    const id=slug(categoryName);if(id.length<2){setMessage('Use a longer name with letters or numbers.');return;}
    setSaving(true);setMessage('');
    try{
      if(addCategory==='dataObject'){
        if(draft.domainElementId!=='master-data'||!draft.processCategoryId)throw new Error('Select a Master Data Area before adding a Data Object.');
        if(!masterDataReady)throw new Error('Data Object catalog is unavailable. Apply the migration first.');
        if(masterDataObjects.some(o=>o.domain_id===draft.domain&&o.category_id===draft.processCategoryId&&o.name.trim().toLowerCase()===categoryName.trim().toLowerCase()))
          throw new Error('This Data Object already exists in the selected Master Data Area.');
        const entry:MasterDataObjectOption={
          id:`tsg-md-obj-${crypto.randomUUID()}`,domain_id:draft.domain,category_id:draft.processCategoryId,
          name:categoryName.trim(),description:categoryDesc.trim()
        };
        await insertMasterDataObject(entry);
        setMasterDataObjects(current=>[...current,entry]);
        setDraft({...draft,dataObjectId:entry.id,dataObjectName:entry.name});
      }else if(addCategory==='domainElement'||addCategory==='changeElement'){
        if(!classificationReady)throw new Error('Classification options are not loaded. Run the new SQL migration first.');
        const kind=addCategory==='domainElement'?'domain_element':'change_element';
        if(classificationOptions.some(o=>o.kind===kind&&(o.id===id||o.label.trim().toLowerCase()===categoryName.trim().toLowerCase())))
          throw new Error('This option already exists. Select the existing value.');
        const entry:QuestionClassificationOption={kind,id,label:categoryName.trim(),description:categoryDesc.trim(),position:classificationOptions.filter(o=>o.kind===kind).length};
        await insertQuestionClassificationOption(entry);
        setClassificationOptions(current=>[...current,entry]);
        setDraft(addCategory==='domainElement'?{...draft,domainElementId:id,domainElementName:entry.label}:{...draft,transformationElementId:id,transformationElementName:entry.label});
      }else if(addCategory==='domain'){
        if(domains.some(d=>d.id===id||d.label.toLowerCase()===categoryName.trim().toLowerCase()))throw new Error('That assessment domain already exists.');
        const entry:AssessmentDomainOption={id,label:categoryName.trim(),description:categoryDesc.trim(),position:domains.length,active:true};
        await upsertAssessmentDomain(entry);setDraft({...draft,domain:id});
      }else if(addCategory==='type'){
        if(processTypes.some(t=>t.id===id||t.name.toLowerCase()===categoryName.trim().toLowerCase()))throw new Error('That process type already exists.');
        const entry:ProcessTypeOption={id,name:categoryName.trim(),description:categoryDesc.trim()};
        await upsertProcessType(entry);setDraft({...draft,processTypeId:id,processCategoryId:undefined,subprocessId:undefined});
      }else{
        const parent=addCategory==='subprocess'?draft.processCategoryId:null;
        if(!draft.processTypeId||(addCategory==='subprocess'&&!parent))throw new Error('Choose a process type and parent category first.');
        if(processes.some(p=>p.id===id||p.name.toLowerCase()===categoryName.trim().toLowerCase()&&p.parent_id===parent))throw new Error('That Business Process already exists.');
        const prefix=draft.domain==='finance'&&draft.domainElementId==='master-data'?'tsg-fin-md-area-custom-'
          :draft.domain==='sales-distribution'?`tsg-sd-${draft.domainElementId==='master-data'?'md-area':'bp'}-custom-`
          :draft.domain==='materials-management'?`tsg-mm-${draft.domainElementId==='master-data'?'md-area':'bp'}-custom-`
          :draft.domain==='integration'?'tsg-int-custom-':'';
        const categoryId=addCategory==='process'&&prefix?`${prefix}${id.slice(0,69-prefix.length)}`:id;
        if(processes.some(p=>p.id===categoryId))throw new Error('A category with this ID already exists.');
        const entry:ProcessOption={id:categoryId,type_id:draft.processTypeId,parent_id:parent||null,name:categoryName.trim(),description:categoryDesc.trim(),example:categoryExample.trim()};
        await upsertProcess(entry);setDraft(addCategory==='subprocess'?{...draft,subprocessId:id}:{...draft,processCategoryId:categoryId,subprocessId:undefined,dataObjectId:undefined,dataObjectName:undefined});
      }
      await refreshBank();setAddCategory(null);setCategoryName('');setCategoryDesc('');setCategoryExample('');
      setMessage('Option saved and available for future questions. Remember to save your question.');
    }catch(e){setMessage(e instanceof Error?e.message:'Unable to create category');}finally{setSaving(false);}
  };
  const choose=(field:keyof AssessmentQuestion,value:string)=>{
    if(!draft)return;
    if(field==='domain'||field==='domainElementId')setShowSharedProcesses(false);
    const category=field==='processCategoryId'?processes.find(p=>p.id===value):undefined;
    setDraft({...draft,[field]:value||undefined,
      ...(field==='processTypeId'?{processCategoryId:undefined,subprocessId:undefined,dataObjectId:undefined,dataObjectName:undefined}:{}),
      ...(field==='domain'?{processCategoryId:undefined,subprocessId:undefined,processTypeId:defaultProcessType(value,draft.domainElementId),dataObjectId:undefined,dataObjectName:undefined}:{}),
      ...(field==='domainElementId'?{processCategoryId:undefined,subprocessId:undefined,
        processTypeId:defaultProcessType(draft.domain,value),
        dataObjectId:undefined,dataObjectName:undefined}:{}),
      ...(field==='processCategoryId'?{processTypeId:category?.type_id||draft.processTypeId,subprocessId:undefined,dataObjectId:undefined,dataObjectName:undefined}:{}),
      ...(field==='dataObjectId'?{dataObjectName:masterDataObjects.find(o=>o.id===value)?.name}:{}),
      ...(field==='domainElementId'?{domainElementName:classificationOptions.find(o=>o.kind==='domain_element'&&o.id===value)?.label}:{}),
      ...(field==='transformationElementId'?{transformationElementName:classificationOptions.find(o=>o.kind==='change_element'&&o.id===value)?.label}:{})
    });
  };
  const filterOptions=useMemo(()=>getQuestionBankFilterOptions(
    rows,{domain:domainFilter,domainElement:elementFilter,category:categoryFilter},classificationOptions,processes,masterDataObjects
  ),[rows,domainFilter,elementFilter,categoryFilter,classificationOptions,processes,masterDataObjects]);
  const filtered=useMemo(()=>filterQuestionBank(rows,{
    search,domain:domainFilter,domainElement:elementFilter,category:categoryFilter,
    dataObject:objectFilter,activity:activityFilter,popit:popitFilter,status:stateFilter
  },domains,processes),[rows,search,domainFilter,elementFilter,categoryFilter,objectFilter,activityFilter,popitFilter,stateFilter,domains,processes]);
  const resetQuestionFilters=()=>{setSearch('');setDomainFilter('');setElementFilter('');setCategoryFilter('');setObjectFilter('');setActivityFilter('');setPopitFilter('');setStateFilter('all');};
  const selectedElementLabel=classificationOptions.find(o=>o.kind==='domain_element'&&o.id===elementFilter)?.label
    ||filterOptions.domainElements.find(o=>o.value===elementFilter)?.label;
  const categoryPlural=selectedElementLabel==='Master Data'?'master data areas':selectedElementLabel==='Reporting'?'reporting areas':selectedElementLabel==='Integration'?'integration categories':'business processes';
  const hasFilters=!!(search||domainFilter||elementFilter||categoryFilter||objectFilter||activityFilter||popitFilter||stateFilter!=='all');
  const isMasterData=draft?.domainElementId==='master-data';
  const editorCategories=getEditorProcessOptions(rows,processes,draft?.domain||'',draft?.domainElementId,
    draft?.processCategoryId,showSharedProcesses);
  const isIntegration=draft?.domainElementId==='integration';
  const context=draft?processContext(draft,processTypes,processes):null;
  return <div className="space-y-5">
    <PageHeading eyebrow="ADMIN / QUESTION MANAGEMENT" title="Question bank & process classification" description="Create, edit, classify and retire questions. Only future assessments inherit changes; submitted and in-progress assessments retain their snapshots."/>
    <InfoBanner>Assessment Domain, Domain Element, Business Process or Master Data Area, Data Object, POPIT and optional subprocess are distinct classifications. Process type remains available under advanced mapping for compatibility. Existing questions have provisional categories marked for review.</InfoBanner>
    <section className="panel p-5 space-y-4" aria-label="Manage assessment areas">
      <div><h2 className="font-bold text-lg">Manage assessment areas</h2><p className="muted text-sm mt-1">Active areas appear below. You can archive any area to stop new questions and assignments while preserving historical submissions and reports. Restoring an area does not automatically republish its retired questions.</p></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {currentDomains.map(domain=>{
          const questionCount=rows.filter(row=>row.content.domain===domain.id&&row.active).length;
          return <div key={domain.id} className="soft-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{domain.label}</h3></div>
            <p className="muted text-xs">{domain.description||'Custom assessment area'} · {questionCount} active questions</p>
            <button type="button" disabled={saving} className="btn-secondary" onClick={()=>void changeDomainStatus(domain)} aria-label={`Archive ${domain.label}`}><Archive size={16}/>Archive area</button>
          </div>;
        })}
      </div>
      {archivedDomains.length>0&&<details className="border-t border-slate-200 dark:border-slate-700 pt-4 group" aria-label="Archived assessment areas">
        <summary className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 font-semibold text-navy-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
          <span className="flex items-center gap-2"><Archive size={18}/>Archived areas <span className="tiny-badge">{archivedDomains.length}</span></span>
          <ChevronDown size={18} className="transition-transform group-open:rotate-180"/>
        </summary>
        <p className="muted text-xs mt-2 mb-3 px-2">Archived areas are excluded from new assessments. Restore an area to reuse it (previously retired questions must be re-published separately), or permanently delete an archived custom area or the legacy Operations area. Deletion removes its retired question-bank rows and Data Objects but never historical assessment snapshots or reports. Other built-in areas cannot be permanently deleted.</p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {archivedDomains.map(domain=><div key={domain.id} className="soft-panel p-4 space-y-3">
            <div className="flex flex-wrap gap-2 items-center"><h3 className="font-semibold">{domain.label}</h3><span className="tiny-badge">Archived</span></div>
            <p className="muted text-xs">{domain.id==='operations'?'Legacy Operations & Process inventory retired. Historical questions and assessments are preserved.':domain.description||'Custom assessment area'}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={saving} className="btn-secondary" onClick={()=>void changeDomainStatus(domain)} aria-label={`Restore ${domain.label}`}><RotateCcw size={16}/>Restore area</button>
              {canPermanentlyDeleteAssessmentArea(domain.id)&&<button type="button" disabled={saving} className="btn-secondary text-rose-700 dark:text-rose-300" onClick={()=>void deleteArchivedDomain(domain)} aria-label={`Permanently delete ${domain.label}`}><Trash2 size={16}/>Delete permanently</button>}
            </div>
          </div>)}
        </div>
      </details>}
    </section>
    {message&&<div role="status"><InfoBanner tone="warning">{message}</InfoBanner></div>}
    <div className="panel p-5 flex flex-wrap gap-3 items-center justify-between"><p className="font-semibold">{active.length} active · {rows.length-active.length} retired · {rows.filter(r=>r.content.classificationNeedsReview).length} classifications to review</p><button className="btn-primary" onClick={()=>edit()}><Plus size={17}/>Add question</button></div>
    {draft&&<section ref={editorRef} className="panel p-5 sm:p-7 space-y-4 scroll-mt-24" aria-label="Question editor">
      <div className="flex items-center justify-between"><h2 className="section-title">{editing==='__new__'?'Create question':`Edit ${draft.id}`}</h2><button className="btn-secondary" onClick={()=>{setDraft(null);setEditing(null);setAddCategory(null);}}><X size={16}/>Close</button></div>
      <div className="grid sm:grid-cols-2 gap-4"><label className="field-label">Question ID<input className="input" value={draft.id} disabled/></label><label className="field-label">Question topic / subcategory<input className="input" value={draft.subcategory} maxLength={120} onChange={e=>setDraft({...draft,subcategory:e.target.value})}/></label></div>
      <label className="field-label">Assessment question<textarea className="input min-h-24" maxLength={500} value={draft.question} onChange={e=>setDraft({...draft,question:e.target.value})}/></label>
      <label className="field-label">Supporting explanation<textarea className="input min-h-16" maxLength={1000} value={draft.description||''} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      {getAssessmentAreaDefinition(draft.domain)&&<AssessmentAreaExplanation key={draft.domain} domainId={draft.domain} domainLabel={domains.find(d=>d.id===draft.domain)?.label||draft.domain}/>}
      <div className="grid md:grid-cols-2 gap-4">
        <div><label className="field-label">Assessment domain<select className="input" value={draft.domain} onChange={e=>choose('domain',e.target.value)}>{domains.filter(d=>d.active).map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('domain')}>+ Other / New domain</button></div>
        <div><label className="field-label">Domain Element<select className="input" value={draft.domainElementId||''} onChange={e=>choose('domainElementId',e.target.value)} disabled={!classificationReady}><option value="">{editing==='__new__'?'Select domain element':'Not classified (legacy question)'}</option>{optionsForKind(classificationOptions,'domain_element').map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('domainElement')}>+ Other / New element</button></div>
        <div><label className="field-label">{isMasterData?'Master Data Area':draft.domainElementId==='reporting'?'Reporting Area':draft.domainElementId==='integration'?'Integration Category':'Business Process'}<select className="input" value={draft.processCategoryId||''} onChange={e=>choose('processCategoryId',e.target.value)}><option value="">{isMasterData?'Select Master Data Area':draft.domainElementId==='reporting'?'Select Reporting Area':isIntegration?'Select Integration Category':'Select Business Process'}</option>{processTypes.filter(type=>editorCategories.some(p=>p.type_id===type.id)).map(type=><optgroup key={type.id} label={type.name}>{editorCategories.filter(p=>p.type_id===type.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('process')}>+ Other / New {isMasterData?'Master Data Area':draft.domainElementId==='reporting'?'Reporting Area':draft.domainElementId==='integration'?'Integration Category':'Business Process'}</button><label className="flex items-center gap-2 mt-2 text-xs muted"><input type="checkbox" checked={showSharedProcesses} onChange={e=>setShowSharedProcesses(e.target.checked)}/>Show shared catalog (advanced)</label>{!showSharedProcesses&&editorCategories.length===0&&<p className="text-xs muted mt-1">No existing processes in this area. Add a new Business Process or enable the shared catalog.</p>}</div>
        {isMasterData&&<div><label className="field-label">Data Object {editing==='__new__'&&['finance','sales-distribution','materials-management'].includes(draft.domain)?'(required)':'(optional)'}<select className="input" value={draft.dataObjectId||''} onChange={e=>choose('dataObjectId',e.target.value)} disabled={!masterDataReady||!draft.processCategoryId}><option value="">Select Data Object</option>{masterDataObjects.filter(object=>object.domain_id===draft.domain&&object.category_id===draft.processCategoryId).map(object=><option key={object.id} value={object.id}>{object.name}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" disabled={!draft.processCategoryId||!masterDataReady} onClick={()=>setAddCategory('dataObject')}>+ Other / New Data Object</button></div>}
        <div><label className="field-label">Transformation / Change Management<select className="input" value={draft.transformationElementId||''} onChange={e=>choose('transformationElementId',e.target.value)} disabled={!classificationReady}><option value="">Select POPIT (optional)</option>{optionsForKind(classificationOptions,'change_element').map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('changeElement')}>+ Other / New change element</button></div>
        <div><label className="field-label">{isIntegration?'Integration Target':draft.domainElementId==='business-process'?'Business Process Object / Subprocess (optional)':'Subprocess (optional)'}<select className="input" value={draft.subprocessId||''} onChange={e=>choose('subprocessId',e.target.value)}><option value="">None</option>{processes.filter(p=>p.parent_id===draft.processCategoryId).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('subprocess')}>+ Other / New {isIntegration?'Integration Target':'subprocess'}</button></div>
      </div>
      <details className="soft-panel p-4" aria-label="Advanced process mapping"><summary className="cursor-pointer font-semibold text-sm">Advanced process mapping (existing process type)</summary><p className="muted text-xs mt-2 mb-3">The selected area/category automatically determines the original Operational, Support or Management type. Keep this mapping for existing scoring, descriptions and reports. Choose a type here before creating a new Business Process.</p><label className="field-label">Process type<select className="input" value={draft.processTypeId||''} onChange={e=>choose('processTypeId',e.target.value)}><option value="">Select type</option>{processTypes.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label><button type="button" className="text-xs text-brand-700 dark:text-sky-300 mt-1" onClick={()=>setAddCategory('type')}>+ Other / New process type</button></details>

      {addCategory&&<div className="soft-panel p-4 space-y-3"><h3 className="font-bold">Create {addCategory==='type'?'process type':addCategory==='domain'?'assessment domain':addCategory==='domainElement'?'domain element':addCategory==='changeElement'?'transformation / change element':addCategory==='dataObject'?'Data Object':addCategory==='process'?(isMasterData?'Master Data Area':draft.domainElementId==='reporting'?'Reporting Area':draft.domainElementId==='integration'?'Integration Category':'Business Process'):addCategory}</h3><input className="input" aria-label="New category name" placeholder="Name" maxLength={120} value={categoryName} onChange={e=>setCategoryName(e.target.value)}/><textarea className="input" aria-label="Category explanation" placeholder="Description (optional)" maxLength={1000} value={categoryDesc} onChange={e=>setCategoryDesc(e.target.value)}/>{addCategory==='process'&&<label className="field-label">Process type for this new category<select className="input" value={draft.processTypeId||''} onChange={e=>choose('processTypeId',e.target.value)}><option value="">Choose a process type</option>{processTypes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}{['process','subprocess'].includes(addCategory)&&<textarea className="input" aria-label="Category example" placeholder="Practical example" maxLength={1000} value={categoryExample} onChange={e=>setCategoryExample(e.target.value)}/>}<div className="flex gap-2"><button className="btn-primary" disabled={saving} onClick={()=>void addTaxonomy()}>Save category</button><button className="btn-secondary" onClick={()=>setAddCategory(null)}>Cancel</button></div></div>}
      <div className="grid md:grid-cols-2 gap-4"><label className="field-label">Process explanation (optional override)<textarea className="input" value={draft.processDescription||''} onChange={e=>setDraft({...draft,processDescription:e.target.value})}/></label><label className="field-label">Practical example (optional override)<textarea className="input" value={draft.processExample||''} onChange={e=>setDraft({...draft,processExample:e.target.value})}/></label></div>
      <label className="field-label">Why this matters (optional)<textarea className="input" value={draft.whyItMatters||''} onChange={e=>setDraft({...draft,whyItMatters:e.target.value})}/></label>
      <div className="grid sm:grid-cols-3 gap-3"><ResponseMeasurementField value={draft.responseType} onConvertToMaturity={()=>setDraft({...draft,responseType:'maturity',options:undefined,optionScores:undefined,reverseScored:false})}/><label className="field-label">Weight (0–10)<input className="input" type="number" step="0.1" min="0.1" max="10" value={draft.weight} onChange={e=>setDraft({...draft,weight:Number(e.target.value)})}/></label><label className="field-label">Sort position<input className="input" type="number" min="0" value={position} onChange={e=>setPosition(Math.max(0,Math.floor(Number(e.target.value)||0)))}/></label></div>
      <div className="grid sm:grid-cols-2 gap-3"><label className="field-label">Scoring method<select className="input" value={draft.scoringRule||'standard'} onChange={e=>setDraft({...draft,scoringRule:e.target.value as 'standard'|'informational'})}><option value="standard">Standard (scored)</option><option value="informational">Informational (not scored)</option></select></label><label className="flex items-center gap-2 text-sm mt-5"><input type="checkbox" checked={!!draft.reverseScored} disabled={!['maturity','agreement','likelihood','yes_no_partial'].includes(draft.responseType)} onChange={e=>setDraft({...draft,reverseScored:e.target.checked})}/>Reverse scoring</label></div>
      {['single','multi'].includes(draft.responseType)&&<label className="field-label">Response choices (one option per line)<textarea className="input" value={(draft.options||[]).join('\n')} onChange={e=>setDraft({...draft,options:e.target.value.split('\n').map(v=>v.trim()).filter(Boolean)})}/></label>}
      {draft.responseType==='single'&&<label className="field-label">Option scores (JSON object, e.g. {`{"Yes":5,"No":1}`})<textarea className="input" value={scoreJson} onChange={e=>setScoreJson(e.target.value)}/></label>}
      <div className="flex flex-wrap gap-4 text-sm">{([['quickAssessment','Legacy Quick flag'],['detailedAssessment','Business Assessment'],['required','Required'],['allowComments','Allow comments'],['notApplicableAllowed','Allow N/A']] as const).map(([key,label])=><label key={key} className="flex items-center gap-2"><input type="checkbox" checked={!!draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.checked})}/>{label}</label>)}</div>
      {draft.classificationNeedsReview&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={!draft.classificationNeedsReview} onChange={e=>setDraft({...draft,classificationNeedsReview:!e.target.checked})}/>I have reviewed and confirmed the process classification</label>}
      <div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={()=>setPreview(v=>!v)}><Eye size={16}/>{preview?'Hide preview':'Preview client card'}</button><button className="btn-primary" disabled={saving||!!addCategory} onClick={()=>void save()}><Check size={16}/>{saving?'Saving…':'Save question'}</button></div>
      {preview&&<div className="soft-panel p-5 space-y-2"><p className="text-xs uppercase font-bold text-brand-600">{domains.find(d=>d.id===draft.domain)?.label} · {draft.domainElementName||'Unclassified domain element'} · {context?.process?.name}</p>{draft.transformationElementName&&<p className="text-xs muted">Transformation / Change: {draft.transformationElementName}</p>}<p className="text-sm muted">{context?.description}</p><p className="text-sm"><strong>Example:</strong> {context?.example}</p><h3 className="font-bold">{draft.question||'Your question appears here'}</h3></div>}
    </section>}
    <section className="panel p-4 space-y-3" aria-label="Question bank search and filters">
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="relative"><Search className="absolute top-3 left-3 text-slate-400" size={17}/><input aria-label="Search questions" className="input pl-10" placeholder="Search questions, processes, objects…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <select aria-label="Filter assessment domain" className="input" value={domainFilter} onChange={e=>{setDomainFilter(e.target.value);setElementFilter('');setCategoryFilter('');setObjectFilter('');setActivityFilter('');setPopitFilter('');}}>
          <option value="">All assessment domains</option>{domains.filter(d=>d.active||stateFilter==='retired').map(d=><option key={d.id} value={d.id}>{d.label}{d.active?'':' (archived)'}</option>)}
        </select>
        <select aria-label="Filter domain element" className="input" value={elementFilter} onChange={e=>{setElementFilter(e.target.value);setCategoryFilter('');setObjectFilter('');setActivityFilter('');}}>
          <option value="">All domain elements</option>{filterOptions.domainElements.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <select aria-label={selectedElementLabel?`Filter ${selectedElementLabel==='Master Data'?'Master Data Area':selectedElementLabel==='Reporting'?'Reporting Area':selectedElementLabel==='Integration'?'Integration Category':'Business Process'}`:'Filter business process or area'} className="input" value={categoryFilter} onChange={e=>{setCategoryFilter(e.target.value);setObjectFilter('');setActivityFilter('');}}>
          <option value="">All {elementFilter?categoryPlural:'business processes / areas'}</option>{filterOptions.categories.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {(selectedElementLabel==='Integration'||selectedElementLabel==='Business Process')&&filterOptions.activities.length>0&&<select
          aria-label={selectedElementLabel==='Integration'?'Filter integration target':'Filter business process object'}
          className="input" value={activityFilter} onChange={e=>setActivityFilter(e.target.value)}>
          <option value="">All {selectedElementLabel==='Integration'?'integration targets':'process objects / subprocesses'}</option>
          {filterOptions.activities.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>}
        {selectedElementLabel==='Master Data'&&<select aria-label="Filter data object" className="input" value={objectFilter} onChange={e=>setObjectFilter(e.target.value)}>
          <option value="">All data objects</option>{filterOptions.dataObjects.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>}
        <select aria-label="Filter transformation or change element (POPIT)" className="input" value={popitFilter} onChange={e=>setPopitFilter(e.target.value)}>
          <option value="">All POPIT elements</option>{filterOptions.popit.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <select className="input" aria-label="Filter question status" value={stateFilter} onChange={e=>setStateFilter(e.target.value as 'all'|'active'|'retired'|'review')}>
          <option value="all">All statuses</option><option value="active">Active</option><option value="retired">Retired</option><option value="review">Needs classification review</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm muted" role="status">Showing {filtered.length} of {rows.length} questions</p>
        {hasFilters&&<button type="button" className="btn-ghost text-sm" onClick={resetQuestionFilters}><X size={15}/>Clear filters</button>}
      </div>
    </section>
    {filtered.map(row=><article key={row.id} className={`panel p-5 ${!row.active?'opacity-70':''}`}><div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap gap-2 mb-2"><span className="tiny-badge">{row.id}</span><span className="tiny-badge">{domains.find(d=>d.id===row.content.domain)?.label||row.content.domain}</span>{row.content.classificationNeedsReview&&<span className="tiny-badge">Needs classification review</span>}{!row.active&&<span className="tiny-badge">Retired</span>}</div><p className="font-semibold">{row.content.question}</p><p className="muted text-xs mt-2">{row.content.domainElementName?`${row.content.domainElementName} · `:''}{processes.find(p=>p.id===row.content.processCategoryId)?.name||row.content.subcategory}{row.content.dataObjectName?` · ${row.content.dataObjectName}`:''}{row.content.transformationElementName?` · ${row.content.transformationElementName}`:''} · Weight {row.content.weight} · {row.content.detailedAssessment?'Business Assessment':'Legacy only'}</p></div><div className="flex gap-2 shrink-0"><button className="btn-secondary" disabled={saving||!row.active} onClick={()=>edit(row)}>Edit</button><button className="btn-ghost" disabled={saving} onClick={()=>void deactivate(row)}>{row.active?<><Trash2 size={16}/>Retire</>:<><RotateCcw size={16}/>Restore</>}</button></div></div></article>)}
    {!filtered.length&&<p className="muted text-center py-8">No matching questions found.</p>}
  </div>;
}
