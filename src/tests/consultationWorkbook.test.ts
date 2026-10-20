import {describe,expect,it} from 'vitest';
import {utils,write,type WorkBook} from 'xlsx';
import {zipSync,strToU8} from 'fflate';
import {extractConsultationRows,getWorkbookColumns,parseConsultationWorkbook,suggestColumnMapping} from '../services/consultationWorkbook';
function workbook(rows:unknown[][]):WorkBook{
  const book=utils.book_new();utils.book_append_sheet(book,utils.aoa_to_sheet(rows),'Consultation');utils.book_append_sheet(book,utils.aoa_to_sheet([['Other sheet']]),'Other');return book;
}
const sample=()=>workbook([['No.','Consultation Question','Response','Topic','Details'],['Q1','Question\nFull text','Answer\nFull text','People','Original notes'],[],['Q2','Second question','','','']]);
const mapping={question_ref:0,question_text:1,original_answer:2,topic:3,imported_notes:4};
describe('Excel consultation import validation and preview',()=>{
  it('reads real xlsx bytes, lists sheets, detects headings and preserves multiline text and order',()=>{
    const bytes=new Uint8Array(write(sample(),{type:'array',bookType:'xlsx'}));
    const book=parseConsultationWorkbook(bytes,'consultation.xlsx');expect(book.SheetNames).toEqual(['Consultation','Other']);
    expect(suggestColumnMapping(getWorkbookColumns(book,'Consultation',1))).toEqual(mapping);
    const preview=extractConsultationRows(book,'Consultation',1,mapping);
    expect(preview.errors).toEqual([]);expect(preview.ignoredRows).toBe(1);
    expect(preview.items[0]).toMatchObject({source_row:2,question_ref:'Q1',question_text:'Question\nFull text',original_answer:'Answer\nFull text'});
    expect(preview.items.map(item=>item.question_ref)).toEqual(['Q1','Q2']);
  });
  it('supports custom headings and manually selected header rows',()=>{
    const book=workbook([['Consultation title'],['Reference','Prompt','What client said'],['A1','Custom question','Custom answer']]);
    const result=extractConsultationRows(book,'Consultation',2,{question_ref:0,question_text:1,original_answer:2});
    expect(result.errors).toEqual([]);expect(result.items[0].original_answer).toBe('Custom answer');
  });
  it('does not auto-map ambiguous duplicate headings',()=>{
    expect(suggestColumnMapping([{index:0,heading:'Question'},{index:1,heading:'Question'}])).toEqual({});
  });
  it('rejects unsupported, empty, fake and excessive workbooks',()=>{
    expect(()=>parseConsultationWorkbook(new Uint8Array([1]),'file.xlsm')).toThrow(/xlsx/);
    expect(()=>parseConsultationWorkbook(new Uint8Array(),'file.xlsx')).toThrow(/nonempty/);
    expect(()=>parseConsultationWorkbook(new Uint8Array(5*1024*1024+1),'file.xlsx')).toThrow(/5 MiB/);
    expect(()=>parseConsultationWorkbook(new Uint8Array([1,2,3]),'file.xlsx')).toThrow(/unencrypted/);
  });
  it('requires a question column, unique mappings, questions on nonblank rows and unique references',()=>{
    expect(extractConsultationRows(sample(),'Consultation',1,{original_answer:2}).errors.join(' ')).toContain('question column');
    expect(extractConsultationRows(sample(),'Consultation',1,{question_text:1,original_answer:1}).errors.join(' ')).toContain('only once');
    const book=workbook([['ID','Question','Answer'],['q1','Question','Answer'],['Q1','Other','Answer'],['q3','','Answer']]);
    const result=extractConsultationRows(book,'Consultation',1,{question_ref:0,question_text:1,original_answer:2});
    expect(result.errors.join(' ')).toMatch(/Row 3.*duplicate/);expect(result.errors.join(' ')).toContain('Row 4');
  });
  it('flags cached formulas for review and rejects formulas without usable cached values or error cells',()=>{
    const book=workbook([['Question','Answer'],['Question one',2],['Question two'],['Question three']]);
    book.Sheets.Consultation.B2={t:'n',f:'1+1',v:2,w:'2'};
    book.Sheets.Consultation.B3={t:'n',f:'1+1'};
    book.Sheets.Consultation.B4={t:'e',v:7};
    const result=extractConsultationRows(book,'Consultation',1,{question_text:0,original_answer:1});
    expect(result.items[0].original_answer).toBe('2');expect(result.warnings).toHaveLength(1);
    expect(result.errors.join(' ')).toContain('no usable cached value');expect(result.errors.join(' ')).toContain('Excel error');
  });
  it('rejects empty sheets, huge cell ranges and more than 2,000 questions',()=>{
    const empty=workbook([]);expect(()=>getWorkbookColumns(empty,'Consultation',1)).toThrow(/empty/);
    const book=sample();book.Sheets.Consultation['!ref']='A1:CM2';expect(()=>getWorkbookColumns(book,'Consultation',1)).toThrow(/64 columns/);
    const rows=workbook([['Question'],...Array.from({length:2001},(_,i)=>[`Question ${i}`])]);
    expect(extractConsultationRows(rows,'Consultation',1,{question_text:0}).errors.join(' ')).toContain('2,000');
  });
  it('rejects macro content and oversized declared ZIP expansion before parsing cells',()=>{
    const macro=zipSync({'xl/workbook.xml':strToU8('<workbook/>'),'[Content_Types].xml':strToU8('<Types/>'),'xl/vbaProject.bin':new Uint8Array([1])});
    expect(()=>parseConsultationWorkbook(macro,'file.xlsx')).toThrow(/Macro/);
    const archive=zipSync({'large.xml':new Uint8Array([1])});const view=new DataView(archive.buffer,archive.byteOffset,archive.byteLength);
    for(let offset=0;offset<archive.length-28;offset++)if(view.getUint32(offset,true)===0x02014b50){view.setUint32(offset+24,31*1024*1024,true);break;}
    expect(()=>parseConsultationWorkbook(archive,'file.xlsx')).toThrow(/30 MiB/);
  });

});
