import {jsPDF} from 'jspdf';
import {appConfig} from '../config/appConfig';
import {DOMAIN_LABELS,type AssessmentRecord,type Recommendation} from '../types/assessment';
import {analyzeAssessment,scoreBand,scoreQuestion} from './scoringService';
import {getRecommendations,recommendationStatusLabel} from './recommendationService';
import {getQuestions,safeFileName} from './assessmentService';
import {backendEnabled} from './supabaseClient';
import {assertCloudReportAccess,getStoredReport,hasConsultantReviewedReport,readCloudReportRecord} from './cloudService';
export type ReportAudience='client'|'admin';
const N=[16,38,61] as const,BLUE=[26,99,180] as const,MUTED=[75,94,115] as const;
const W=210, H=297, M=18, BODY=174;
// Standard PDF Helvetica supports Latin-1, not arbitrary Unicode. Normalize common
// typographic punctuation while leaving the saved database text untouched.
const clean=(s:unknown):string=>String(s??'Not provided').normalize('NFC')
  .replace(/\r\n?/g,'\n').replace(/[\u2010-\u2015\u2022]/g,'-')
  .replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\u2026/g,'...')
  .replace(/[^\x20-\x7e\xa0-\xff\n\t]/gu,'?');
const scoreText=(s:number|null)=>s===null?'Not assessed':`${s.toFixed(2)} / 5`;
function rgb(doc:jsPDF,[r,g,b]:readonly number[]){doc.setTextColor(r,g,b);}
function fill(doc:jsPDF,[r,g,b]:readonly number[]){doc.setFillColor(r,g,b);}
async function loadLogoAsPng():Promise<string|null>{
  try{
    const image=new Image();image.crossOrigin='anonymous';image.src=appConfig.branding.appMark;
    await image.decode();const canvas=document.createElement('canvas');canvas.width=240;canvas.height=240;
    const ctx=canvas.getContext('2d');if(!ctx)return null;ctx.drawImage(image,0,0,240,240);
    return canvas.toDataURL('image/png');
  }catch{return null;}
}
export async function makePdf(record:AssessmentRecord,audience:ReportAudience='client'):Promise<jsPDF>{
  const report=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
  const data=analyzeAssessment(record),recommendations=getRecommendations(record),questions=getQuestions(record);
  const logo=await loadLogoAsPng(); let y=32;
  let continuationLabel='Assessment Report';
  const domainLabel=(id:string)=>record.domainNames?.[id]||DOMAIN_LABELS[id]||id;
  const newPage=(label='Assessment Report')=>{
    report.addPage();y=27;
    fill(report,N);report.rect(0,0,W,11,'F');rgb(report,[255,255,255]);report.setFont('helvetica','bold');report.setFontSize(8);
    report.text(clean(appConfig.branding.appName).toUpperCase(),M,7.3);
    rgb(report,MUTED);report.setFontSize(8);report.text(clean(label),W-M,20,{align:'right'});
  };
  const ensure=(required:number)=>{if(y+required>H-26)newPage(continuationLabel);};
  const para=(value:string,options:{size?:number;bold?:boolean;indent?:number;spaceAfter?:number;color?:readonly number[];leading?:number}={})=>{
    const {size=10,bold=false,indent=0,spaceAfter=3,color=N,leading=5}=options;
    report.setFont('helvetica',bold?'bold':'normal');report.setFontSize(size);rgb(report,color);
    const text=clean(value)||'-'; const lines=report.splitTextToSize(text,BODY-indent) as string[];
    for(const line of lines){
      ensure(leading+1);
      // A page break draws a header and changes the active font and color.
      report.setFont('helvetica',bold?'bold':'normal');report.setFontSize(size);rgb(report,color);
      report.text(line,M+indent,y);y+=leading;
    }
    y+=spaceAfter;
  };
  const head=(value:string)=>{
    ensure(23);y+=4;fill(report,BLUE);report.roundedRect(M,y-3,3.2,9,1.2,1.2,'F');
    report.setFont('helvetica','bold');report.setFontSize(14);rgb(report,N);
    report.text(clean(value),M+8,y+3.5);y+=14;
  };
  const minihead=(value:string)=>{ensure(16);report.setFont('helvetica','bold');report.setFontSize(10.4);rgb(report,N);report.text(clean(value),M,y);y+=7;};
  const chip=(key:string,value:string)=>{
    ensure(10);fill(report,[241,246,252]);report.roundedRect(M,y-5,BODY,10,2,2,'F');
    report.setFont('helvetica','bold');report.setFontSize(9);rgb(report,MUTED);report.text(clean(key),M+4,y+1);
    rgb(report,N);report.text(clean(value),W-M-4,y+1,{align:'right'});y+=13;
  };
  const scoreBars=()=>{
    ensure(12);report.setFontSize(9.3);
    for(const [i,d] of data.domains.entries()){
      ensure(13);const top=y; report.setFont('helvetica','normal');rgb(report,N);
      report.text(clean(domainLabel(d.domain)),M,top+3.5);fill(report,[231,237,244]);report.roundedRect(M+59,top-1,93,5,2,2,'F');
      if(d.score!==null){fill(report,BLUE);report.roundedRect(M+59,top-1,93*d.score/5,5,2,2,'F');}
      report.setFont('helvetica','bold');rgb(report,N);
      report.text(d.score===null?'--':d.score.toFixed(2),W-M-2,top+3.3,{align:'right'});y+=12;
    }y+=3;
  };
  const radar=()=>{
    if(data.domains.length<3)return;
    ensure(90);const cx=W/2,cy=y+41,r=34;
    const angle=(i:number)=>-Math.PI/2+i*2*Math.PI/data.domains.length;
    const pos=(i:number,n:number)=>[cx+Math.cos(angle(i))*n,cy+Math.sin(angle(i))*n] as const;
    report.setDrawColor(211,222,235);report.setLineWidth(.35);
    for(let ring=1;ring<=5;ring++)for(let i=0;i<data.domains.length;i++){
      const p=pos(i,r*ring/5),q=pos((i+1)%data.domains.length,r*ring/5);report.line(p[0],p[1],q[0],q[1]);
    }
    for(let i=0;i<data.domains.length;i++){const p=pos(i,r);report.line(cx,cy,p[0],p[1]);}
    const pts=data.domains.map((d,i)=>pos(i,r*(d.score||0)/5));
    fill(report,[209,228,250]);
    for(let i=0;i<data.domains.length;i++)report.triangle(cx,cy,...pts[i],...pts[(i+1)%data.domains.length],'F');
    report.setDrawColor(31,102,181);report.setLineWidth(1);
    for(let i=0;i<data.domains.length;i++)report.line(...pts[i],...pts[(i+1)%data.domains.length]);
    report.setFont('helvetica','normal');report.setFontSize(8);rgb(report,N);
    data.domains.forEach((domain,i)=>{const [tx,ty]=pos(i,r+11);report.text(clean((domainLabel(domain.domain)).split(' ')[0]),tx,ty,{align:'center'});});
    y+=86;
  };
  // COVER - print palette is independent of screen theme.
  fill(report,N);report.rect(0,0,W,H,'F');
  fill(report,[31,79,111]);report.circle(191,20,87,'F');fill(report,[31,99,144]);report.circle(210,247,73,'F');
  if(logo)report.addImage(logo,'PNG',M,24,24,24);
  report.setFont('helvetica','bold');report.setFontSize(10);rgb(report,[149,209,231]);
  report.text(clean(appConfig.consultant.companyName).toUpperCase(),M,66);
  report.setFontSize(27);rgb(report,[255,255,255]);report.text('Business',M,100);
  report.text('Improvement',M,112);report.text('Assessment',M,124);
  fill(report,[108,213,218]);report.roundedRect(M,138,22,2,1,1,'F');
  report.setFont('helvetica','normal');report.setFontSize(11);rgb(report,[214,232,247]);
  report.text(clean(record.type==='quick'?'Quick / Preliminary Report':'Detailed / Comprehensive Report'),M,157);
  report.setFont('helvetica','bold');report.setFontSize(19);rgb(report,[255,255,255]);
  const orgLines=report.splitTextToSize(clean(record.company.organizationName),BODY) as string[];
  orgLines.slice(0,2).forEach((line,i)=>report.text(line,M,182+i*11));
  report.setFont('helvetica','normal');report.setFontSize(10);rgb(report,[197,220,239]);
  report.text(`Assessment Date  ${new Date(record.submittedAt||record.createdAt).toLocaleDateString('en-GB')}`,M,217);
  report.text(`Prepared For  ${clean(record.company.contactPerson)}`,M,228);
  report.text('CONFIDENTIAL  |  MANAGEMENT USE',M,269);
  if(record.isDemo){report.setFont('helvetica','bold');report.setFontSize(11);rgb(report,[255,226,169]);report.text('EXAMPLE REPORT - FICTIONAL DATA',M,252);}
  newPage('Executive Summary');
  continuationLabel='Executive Summary (Continued)';
  head('Executive Summary');
  // Saved executive summary text leads the section, without a separate label.
  if(record.executiveSummaryRemarks?.trim()){
    para(record.executiveSummaryRemarks,{size:10,spaceAfter:5});
  }
  para(`This ${record.type} assessment reviews ${data.domains.length} selected business area(s) for ${record.company.organizationName}. Results reflect client-supplied responses, not independent verification.`);
  para(`Assessed areas: ${data.domains.map(d=>domainLabel(d.domain)).join(', ')}. Other business domains were outside this assessment scope and have not been evaluated.`,{size:9.1,color:MUTED});
  chip('Overall Maturity',scoreText(data.overall));chip('Classification',data.overall===null?'Insufficient data':data.classification.label);
  chip('Assessment Completion',`${data.completion}% (${data.answered} of ${data.total} questions)`);
  chip('Evidence Indicated',`${data.evidenceConfidence} (self-reported, unverified)`);
  if(record.type==='quick')para('PRELIMINARY FINDINGS: This short assessment samples a limited number of controls and cannot establish verified compliance or maturity.',{size:9.5,bold:true,color:[146,93,37]});
  minihead('Strongest Assessed Domains');
  const strengths=[...data.domains].filter(d=>d.score!==null).sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,3);
  strengths.forEach(d=>para(`${domainLabel(d.domain)}: ${scoreText(d.score)}`,{size:9.5,spaceAfter:1}));
  y+=4;minihead('Top Improvement Priorities');
  if(!recommendations.length)para('No low-scoring applicable answers were provided. Validate coverage and supporting evidence.',{size:9.5});
  if(appConfig.reports.includeRecommendations)recommendations.slice(0,3).forEach((r,i)=>para(`${i+1}. ${r.action}`,{size:9.5,spaceAfter:3}));
  continuationLabel='Assessment Report';
  if(appConfig.reports.includeCharts){
    head('Business Maturity By Domain');scoreBars();
    if(data.domains.length>=3&&data.domains.every(d=>d.score!==null)){head('Assessed-Domain Radar');radar();}
    para('Charts display weighted averages from applicable scored responses. Missing / unknown / not applicable items are excluded from scores, not treated as positive outcomes.',{size:8.7,color:MUTED});
  }
  head('Risk Indicator Distribution');
  para(`Critical: ${data.riskDistribution.Critical}   |   High: ${data.riskDistribution.High}   |   Medium: ${data.riskDistribution.Medium}   |   Low: ${data.riskDistribution.Low}`,{size:10});
  para('Risk levels count question-level maturity gaps and are screening indicators rather than quantified event probabilities.',{size:9,color:MUTED});
  head('Detailed Domain Analysis');
  for(const d of data.domains){
    ensure(36);minihead(`${domainLabel(d.domain)}  |  ${scoreText(d.score)}${d.score===null?'':`  |  ${scoreBand(d.score).label}`}`);
    para(`Question coverage: ${d.answered} of ${d.available}. Subcategories: ${d.subcategories.filter(s=>s.score!==null).map(s=>`${s.name} (${s.score?.toFixed(2)})`).join('; ')||'Not enough data'}.`,{size:9.3});
    const recs=appConfig.reports.includeRecommendations?recommendations.filter(r=>r.domain===d.domain).slice(0,record.type==='quick'?2:3):[];
    if(recs.length){for(const r of recs)para(`OBSERVATION: ${r.issue}\nHYPOTHESIS (not verified): ${r.rootCauseHypothesis}\nRECOMMENDATION: ${r.action}`,{size:9.2,spaceAfter:4});}
    else para('No scored gap identified in completed, applicable responses for this domain.',{size:9.1,color:MUTED});
  }
  if(appConfig.reports.includeRecommendations){
  head('Prioritized Improvement Blueprint');
  para('Recommended actions are hypotheses for consultant review. Assign an owner, validate the evidence and agree targets before implementing.',{size:9.5});
  // Always include consultant-edited actions in the official PDF, even when
  // they fall outside the usual client summary limit (8 quick / 15 detailed).
  const clientLimit=record.type==='quick'?8:15;
  const priorityRecs=recommendations.filter((r,i)=>audience==='admin'||i<clientLimit||
    Boolean(record.recommendationEdits?.[r.id]));
  for(const [i,r] of priorityRecs.entries()){
    ensure(28);minihead(`${i+1}. ${r.priority}  |  ${domainLabel(r.domain)}  |  ${r.timeframe.replace(' days',' Days').replace('Longer term','Longer Term')}`);
    para(r.action,{size:9.2,spaceAfter:1});
    para(`Owner: ${r.suggestedOwner}  |  Recommendation Status: ${recommendationStatusLabel(r.status)}  |  Effort: ${r.effort}  |  Indicator: ${r.successIndicator}`,{size:8.5,color:MUTED,spaceAfter:4});
  }
  if(recommendations.length>priorityRecs.length)para(`${recommendations.length-priorityRecs.length} additional response-linked recommendations are available in the consultant review.`,{size:9});
  }
  if(audience==='admin'&&appConfig.reports.includeDetailedAnswers){
    head('Full Assessment Response Register');
    para('The following items preserve the questionnaire and client comments as provided at submission. A dash for score means informational, unknown or not applicable.',{size:9,color:MUTED});
    for(const [i,q] of questions.entries()){
      ensure(25);minihead(`${i+1}. ${domainLabel(q.domain)}  |  ${q.id}`);
      para(q.question,{size:9.4,bold:true,spaceAfter:1});
      const a=record.answers[q.id];const val=a?.value===undefined||a?.value===null||a?.value===''?'Unanswered':
        a.value==='not_applicable'?'Not Applicable':a.value==='unknown'?"Don't Know / Needs Review":Array.isArray(a.value)?a.value.join(', '):String(a.value);
      const qs=scoreQuestion(q,a);para(`Answer: ${val}     Score: ${qs===null?'-':`${qs.toFixed(2)} / 5`}`,{size:9.2,spaceAfter:1});
      if(a?.comment)para(`Client comment: ${a.comment}`,{size:9.1,spaceAfter:1,color:MUTED});
      if(a?.evidence)para(`Evidence reported: ${a.evidence} (not independently verified)`,{size:8.7,spaceAfter:1,color:MUTED});
      const matched=recommendations.find(r=>r.supportingQuestionIds.includes(q.id));
      if(matched)para(`Finding: ${matched.action}`,{size:8.7,spaceAfter:2,color:BLUE});
      y+=3;
    }
  }
  head('Methodology And Limitations');
  para('Each scored response is normalized to a 1-5 scale. Risk-worded likelihood questions are reverse scored; unknown and not applicable responses are omitted. Domain means use question weights, and the overall mean uses configured domain weights. Percent is score / 5 x 100. Critical <1.80; Developing 1.80-2.59; Needs Improvement 2.60-3.39; Established 3.40-4.19; Optimized >=4.20.',{size:9});
  para('The assessment is an indicative management-screening tool based on self-reported information. Evidence labels are unverified. Scores do not certify legal compliance, cybersecurity controls, financial health or ISO conformance. Legal advice must account for country, state and industry. Monetary benefits have not been estimated without supporting financial inputs.',{size:9});
  para(`Question bank version: ${record.questionBankVersion}  |  Report type: ${audience}  |  ${clean(appConfig.consultant.companyName)}`,{size:9,color:MUTED});
  const pages=report.getNumberOfPages();for(let p=2;p<=pages;p++){
    report.setPage(p);report.setDrawColor(216,224,233);report.line(M,H-18,W-M,H-18);
    report.setFont('helvetica','normal');report.setFontSize(7.5);rgb(report,MUTED);
    report.text(clean(`${appConfig.branding.appName} | Confidential | Indicative assessment`),M,H-12);
    report.text(`${p} / ${pages}`,W-M,H-12,{align:'right'});
  }
  return report;
}
export async function downloadReport(record:AssessmentRecord,audience:ReportAudience='client'){
  if(backendEnabled&&!record.isDemo){
    const access=await assertCloudReportAccess(record.id,audience);
    // Clients must download the exact consultant-approved PDF stored at release,
    // not recreate a potentially stale report from the local browser state.
    // Older releases were stored as administrator PDFs at submission time.
    // Preserve their previous client-PDF behavior until explicitly re-released.
    if(audience==='client'&&access.reviewStatus==='ready'&&await hasConsultantReviewedReport(record.id))return getStoredReport(record.id);
    // Fresh database remarks and action revisions for administrator downloads/previews.
    record=await readCloudReportRecord(record.id);
    if(!access.isAdmin&&record.reviewStatus!=='ready')throw new Error('The consultant has not released these findings.');
  }
  const pdf=await makePdf(record,audience);pdf.save(`${safeFileName(record.company.organizationName)}-${record.type}-${audience}-report.pdf`);
}
