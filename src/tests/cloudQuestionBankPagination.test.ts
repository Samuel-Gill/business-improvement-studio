import {beforeEach,describe,expect,it,vi} from 'vitest';
import {readCloudBank,listCloudQuestions} from '../services/cloudService';
import type {AssessmentQuestion} from '../types/assessment';

const mocked=vi.hoisted(()=>({from:vi.fn()}));
vi.mock('../services/supabaseClient',()=>({supabase:{from:mocked.from}}));
const question=(i:number):AssessmentQuestion=>({id:`PAGE-${i}`,domain:'hr',subcategory:'HR',question:`Question ${i}?`,
  responseType:'maturity',weight:1,required:true,allowComments:true,quickAssessment:false,detailedAssessment:true});
function serve(rows:{id:string;content:AssessmentQuestion;position:number;active:boolean}[],failureAt=-1){
  const range=vi.fn(async(start:number,end:number)=>start===failureAt
    ?{data:null,error:new Error('Page unavailable')}
    :{data:rows.slice(start,end+1),error:null});
  const builder={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),order:vi.fn().mockReturnThis(),range};
  mocked.from.mockReturnValue(builder);
  return builder;
}
beforeEach(()=>mocked.from.mockReset());
describe('published HR content across the Supabase response limit',()=>{
  it('loads all 1,142 question definitions in deterministic pages',async()=>{
    const rows=Array.from({length:1142},(_,i)=>({id:`PAGE-${i}`,content:question(i),position:i,active:true}));
    const query=serve(rows);
    const bank=await readCloudBank();
    expect(bank).toEqual(rows.map(row=>row.content));
    expect(query.range.mock.calls).toEqual([[0,499],[500,999],[1000,1499]]);
    expect(query.eq).toHaveBeenCalledWith('active',true);
    expect(query.order.mock.calls).toEqual(Array.from({length:3},()=>[['position',{ascending:true}],['id',{ascending:true}]]).flat());
  });
  it('includes active and retired rows in the paginated administrator list',async()=>{
    const rows=Array.from({length:1500},(_,i)=>({id:`PAGE-${i}`,content:question(i),position:7,active:i%3!==0}));
    const query=serve(rows);
    expect(await listCloudQuestions()).toEqual(rows);
    expect(query.eq).not.toHaveBeenCalled();
    expect(query.range.mock.calls).toEqual([[0,499],[500,999],[1000,1499],[1500,1999]]);
  });
  it('propagates later-page failures instead of returning a partial assessment bank',async()=>{
    const rows=Array.from({length:1142},(_,i)=>({id:`PAGE-${i}`,content:question(i),position:i,active:true}));
    serve(rows,1000);
    await expect(readCloudBank()).rejects.toThrow('Page unavailable');
    serve(rows,500);
    await expect(listCloudQuestions()).rejects.toThrow('Page unavailable');
  });
});
