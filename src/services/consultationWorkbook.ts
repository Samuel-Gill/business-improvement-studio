import {read,utils,type CellObject,type WorkBook} from 'xlsx';
import {unzipSync} from 'fflate';
import type {ConsultationImportItem} from '../types/consultation';

export const CONSULTATION_LIMITS={fileBytes:5*1024*1024,expandedBytes:30*1024*1024,rows:2000,columns:64,sheets:20,headerRows:50,payloadBytes:8*1024*1024} as const;
export type ConsultationField=Exclude<keyof ConsultationImportItem,'source_row'>;
export type ColumnMapping=Partial<Record<ConsultationField,number>>;
export const IMPORT_FIELDS:{key:ConsultationField;label:string;aliases:string[]}[]=[
  {key:'question_ref',label:'Question reference / No.',aliases:['question id','question number','question no','no','number','id']},
  {key:'question_text',label:'Consultation question (required)',aliases:['consultation question','question','question text','consultation questions','questions']},
  {key:'original_answer',label:'Client answer',aliases:['answer','response','client answer','client response','answers','responses']},
  {key:'topic',label:'Topic / category',aliases:['topic','category','hr function','function']},
  {key:'imported_notes',label:'Imported notes',aliases:['notes','details','additional details']}
];
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

/** Inspect ZIP directory BEFORE decompression; no uploaded workbook or code is retained/executed. */
export function parseConsultationWorkbook(bytes:Uint8Array,fileName:string):WorkBook{
  if(!/\.xlsx$/i.test(fileName))throw new Error('Choose an .xlsx workbook. Macro-enabled and legacy files are not supported.');
  if(!bytes.length||bytes.length>CONSULTATION_LIMITS.fileBytes)throw new Error('Workbook must be nonempty and no larger than 5 MiB.');
  if(bytes[0]!==0x50||bytes[1]!==0x4b)throw new Error('This file is not an unencrypted .xlsx workbook.');
  let expanded=0,entries=0;const names=new Set<string>();
  try{
    unzipSync(bytes,{filter:entry=>{
      expanded+=entry.originalSize;entries++;names.add(entry.name);
      if(expanded>CONSULTATION_LIMITS.expandedBytes||entries>2000)throw new Error('Workbook expands beyond the 30 MiB / 2,000 ZIP-entry limit.');
      if(/vbaProject|macrosheets\//i.test(entry.name))throw new Error('Macro content is not supported. Export a plain .xlsx workbook.');
      return false;
    }});
  }catch(e){throw new Error(e instanceof Error?e.message:'Invalid workbook archive.');}
  if(!names.has('xl/workbook.xml')||!names.has('[Content_Types].xml'))throw new Error('Expected an Excel .xlsx workbook.');
  const book=read(bytes,{type:'array',cellFormula:true,cellText:true,cellHTML:false,bookVBA:false,
    sheetRows:CONSULTATION_LIMITS.rows+CONSULTATION_LIMITS.headerRows+1});
  if(!book.SheetNames.length||book.SheetNames.length>CONSULTATION_LIMITS.sheets)throw new Error('Workbook must contain 1–20 worksheets.');
  return book;
}
function displayCell(cell:CellObject|undefined):{text:string;warning?:string;error?:string}{
  if(!cell)return {text:''};
  if(cell.t==='e')return {text:'',error:'Excel error value; replace it with text.'};
  if(cell.f&&(cell.v===undefined||cell.v===null||String(cell.v).trim()===''))return {text:'',error:'Formula has no usable cached value. Paste values in Excel and re-upload.'};
  const text=typeof cell.v==='string'?cell.v:cell.w??(cell.v===undefined||cell.v===null?'':String(cell.v));
  return {text,...(cell.f?{warning:'Formula cached value used; verify it is current. No formula was executed.'}:{})};
}
function sheetBounds(book:WorkBook,sheetName:string){
  const sheet=book.Sheets[sheetName];
  if(!sheet)throw new Error('Choose an available worksheet.');
  const ref=sheet['!fullref']||sheet['!ref'];
  if(!ref)throw new Error('This worksheet is empty.');
  const range=utils.decode_range(ref);
  if(range.e.c>=CONSULTATION_LIMITS.columns)throw new Error('Worksheet exceeds 64 columns. Export only the consultation columns.');
  if(range.e.r>=CONSULTATION_LIMITS.rows+CONSULTATION_LIMITS.headerRows)throw new Error('Worksheet exceeds 2,050 rows including headings. Split it before importing.');
  return {sheet,range};
}
export function getWorkbookColumns(book:WorkBook,sheetName:string,headerRow:number){
  if(!Number.isInteger(headerRow)||headerRow<1||headerRow>50)throw new Error('Header row must be between 1 and 50.');
  const {sheet,range}=sheetBounds(book,sheetName);
  if(headerRow>range.e.r+1)throw new Error('The selected header row is outside this worksheet.');
  return Array.from({length:range.e.c+1},(_,index)=>{
    const value=displayCell(sheet[utils.encode_cell({r:headerRow-1,c:index})]);
    return {index,letter:utils.encode_col(index),heading:value.text,label:`${utils.encode_col(index)} — ${value.text||'(no heading)'}`};
  });
}
export function suggestColumnMapping(columns:{index:number;heading:string}[]):ColumnMapping{
  const mapping:ColumnMapping={};
  for(const field of IMPORT_FIELDS){
    const matches=columns.filter(c=>field.aliases.includes(normalize(c.heading)));
    if(matches.length===1)mapping[field.key]=matches[0].index;
  }
  return mapping;
}
export function extractConsultationRows(book:WorkBook,sheetName:string,headerRow:number,mapping:ColumnMapping){
  const columns=getWorkbookColumns(book,sheetName,headerRow);
  const errors:string[]=[],warnings:string[]=[],items:ConsultationImportItem[]=[];
  const validKeys=new Set(IMPORT_FIELDS.map(f=>f.key));
  const entries=Object.entries(mapping).filter(([,value])=>value!==undefined);
  if(entries.some(([key,value])=>!validKeys.has(key as ConsultationField)||!Number.isInteger(value)||Number(value)<0||Number(value)>=columns.length))errors.push('Choose valid columns for every mapped field.');
  if(mapping.question_text===undefined)errors.push('Map the consultation question column.');
  if(new Set(entries.map(([,value])=>value)).size!==entries.length)errors.push('Each Excel column can be mapped only once.');
  if(errors.length)return {items,errors,warnings,ignoredRows:0};
  const {sheet,range}=sheetBounds(book,sheetName);const refs=new Set<string>();let ignoredRows=0;
  for(let row=headerRow;row<=range.e.r;row++){
    const item:ConsultationImportItem={source_row:row+1,question_ref:'',question_text:'',original_answer:'',topic:'',imported_notes:''};
    let hasProblem=false;
    for(const {key,label} of IMPORT_FIELDS){
      const column=mapping[key];if(column===undefined)continue;
      const value=displayCell(sheet[utils.encode_cell({r:row,c:column})]);
      item[key]=value.text;
      if(value.error){errors.push(`Row ${row+1}, ${label}: ${value.error}`);hasProblem=true;}
      if(value.warning)warnings.push(`Row ${row+1}, column ${utils.encode_col(column)}: ${value.warning}`);
      const limit=key==='question_ref'?200:key==='topic'?1000:32767;
      if(value.text.length>limit){errors.push(`Row ${row+1}, ${label}: exceeds ${limit.toLocaleString()} characters.`);hasProblem=true;}
    }
    if(!hasProblem&&IMPORT_FIELDS.every(f=>!item[f.key].trim())){ignoredRows++;continue;}
    if(!item.question_text.trim())errors.push(`Row ${row+1}: a question is required when other mapped cells have content.`);
    const ref=item.question_ref.trim().toLowerCase();
    if(ref&&refs.has(ref))errors.push(`Row ${row+1}: duplicate question reference “${item.question_ref}”.`);
    if(ref)refs.add(ref);
    items.push(item);
  }
  if(!items.length)errors.push('No questions were found below the selected header row.');
  if(items.length>CONSULTATION_LIMITS.rows)errors.push('Import at most 2,000 questions at a time.');
  if(new TextEncoder().encode(JSON.stringify(items)).byteLength>CONSULTATION_LIMITS.payloadBytes)errors.push('Extracted consultation text exceeds 8 MiB. Split the workbook.');
  return {items,errors,warnings,ignoredRows};
}
