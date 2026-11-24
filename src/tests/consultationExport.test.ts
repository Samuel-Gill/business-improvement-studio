import {describe,expect,it} from 'vitest';
import {read,utils,write} from 'xlsx';
import {buildConsultationReviewWorkbook,consultationReviewFilename} from '../services/consultationExport';
import type {ConsultationItem,InitialConsultation} from '../types/consultation';

const timestamp='2026-11-24T12:00:00Z';
const record:InitialConsultation={
  id:'00000000-0000-4000-8000-000000000001',client_user_id:'client',original_username:'TEST/CLIENT',
  original_client_name:'Example Client',original_organization_name:'Example Company',industry:'Technology',
  title:'Initial Consultation',consultation_date:'2026-11-24',source_filename:'sample.xlsx',source_worksheet:'Initial Consultation',
  header_row:1,column_mapping:{question_text:0},status:'in_review',observations:'Summary\nSecond line',created_by:'admin',
  created_at:timestamp,updated_at:timestamp,reviewed_by:null,reviewed_at:null,revision:5,
  item_count:2,answered_count:1,reviewed_count:2,scored_count:1,average_score:4
};
const first:ConsultationItem={
  id:'item1',consultation_id:record.id,position:1,source_row:2,question_ref:'001',question_text:'Question\nTwo lines',
  original_answer:'=1+1',topic:'Process',imported_notes:'Source note',consultant_remarks:'Saved remarks\nMore detail',
  consultant_score:4,review_status:'reviewed',reviewed_by:'admin',reviewed_at:timestamp,revision:2,updated_at:timestamp
};
const second:ConsultationItem={...first,id:'item2',position:2,source_row:4,question_ref:'002',original_answer:'',consultant_score:null,consultant_remarks:''};

describe('saved consultation Excel export',()=>{
  it('round trips the saved summary and every question in original order with text and numeric ratings intact',()=>{
    const book=buildConsultationReviewWorkbook(record,[second,first]);
    const saved=read(write(book,{type:'array',bookType:'xlsx'}),{type:'array'});
    expect(saved.SheetNames).toEqual(['Summary','Questions and review']);
    const summary=Object.fromEntries(utils.sheet_to_json<[string,unknown]>(saved.Sheets.Summary,{header:1}));
    expect(summary).toMatchObject({'Consultant observations':record.observations,'Average rating (out of 5)':4,'Review status':'In Review','Reviewed':2});
    const questions=saved.Sheets['Questions and review'];
    const rows=utils.sheet_to_json<unknown[]>(questions,{header:1,defval:''});
    expect(rows).toHaveLength(3);
    expect(rows[1].slice(0,10)).toEqual([1,2,'001','Process','Question\nTwo lines','=1+1','Source note','Saved remarks\nMore detail',4,'Reviewed']);
    expect(rows[2].slice(0,10)).toEqual([2,4,'002','Process','Question\nTwo lines','','Source note','','Not scored','Reviewed']);
    expect(questions.F2.t).toBe('s');expect(questions.F2.f).toBeUndefined();
  });
  it('rejects partial, duplicate-position or unrelated consultation rows instead of exporting incomplete data',()=>{
    expect(()=>buildConsultationReviewWorkbook(record,[first])).toThrow(/complete/);
    expect(()=>buildConsultationReviewWorkbook(record,[first,first])).toThrow(/complete/);
    expect(()=>buildConsultationReviewWorkbook(record,[first,{...second,consultation_id:'unrelated'}])).toThrow(/complete/);
  });
  it('uses a safe, identifiable filename without path separators',()=>{
    expect(consultationReviewFilename(record)).toBe('TSG-consultation-TEST-CLIENT-2026-11-24-00000000.xlsx');
  });
});
