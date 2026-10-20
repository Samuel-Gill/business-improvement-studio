import {beforeEach,describe,expect,it,vi} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {AssessmentSelectionPage} from '../pages/AssessmentSelectionPage';
import {SavedAssessmentsPanel} from '../components/assessment/SavedAssessmentsPanel';
import {ConsultantOverviewPage} from '../pages/ConsultantOverviewPage';
import {createBusinessAssessment,getQuestions} from '../services/assessmentService';
import {useStudioStore} from '../store/useStudioStore';
vi.mock('../auth/AuthProvider',()=>({useAuth:()=>({user:{id:'client',role:'client',displayName:'Test Client'}})}));
vi.mock('../services/supabaseClient',()=>({backendEnabled:true,supabase:null}));
// Zustand's server snapshot is intentionally its initial state. Use the test's controlled state for SSR.
vi.mock('../store/useStudioStore',async()=>{
  const original=await vi.importActual<typeof import('../store/useStudioStore')>('../store/useStudioStore');
  const hook=Object.assign((selector?:(state:ReturnType<typeof original.useStudioStore.getState>)=>unknown)=>selector?selector(original.useStudioStore.getState()):original.useStudioStore.getState(),original.useStudioStore);
  return {useStudioStore:hook};
});
function draft(name='Answered organization'){
  return createBusinessAssessment({organizationName:name,industry:'Services',contactPerson:'Test Client',contactEmail:'test@example.test',assessmentType:'quick',consent:true},{},undefined,['hr']);
}
const render=(element:React.ReactNode)=>renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>);
beforeEach(()=>{useStudioStore.setState({records:[],assignedDomains:['hr'],activeUserId:'client'});});
describe('client assessment entry and resume screens',()=>{
  it('offers one full Business Assessment start and shows assigned domains',()=>{
    const html=render(<AssessmentSelectionPage/>);
    expect(html).toContain('Business Assessment');expect(html).toContain('Start New Assessment');expect(html).toContain('People &amp; Organization');
    expect(html).not.toContain('Choose quick');expect(html).not.toContain('Choose detailed');expect(html).not.toContain('Quick business assessment');
    expect(html.match(/>Start Assessment</g)).toHaveLength(1);
  });
  it('hides unanswered drafts in both resume cards and the client assessment directory',()=>{
    const empty=draft('Unanswered organization');const answered=draft();answered.answers[getQuestions(answered)[0].id]={value:'unknown',updatedAt:answered.updatedAt};
    useStudioStore.setState({records:[empty]});expect(render(<SavedAssessmentsPanel/>)).toBe('');
    useStudioStore.setState({records:[empty,answered]});
    for(const html of [render(<SavedAssessmentsPanel/>),render(<ConsultantOverviewPage/>)]){
      expect(html).not.toContain('Unanswered organization');expect(html).toContain('Answered organization');
    }
  });
  it('shows Review & submit without requiring maturity-scored answers, and hides a submitted resume card',()=>{
    const record=draft();for(const question of getQuestions(record))record.answers[question.id]={value:'not_applicable',updatedAt:record.updatedAt};useStudioStore.setState({records:[record]});
    expect(render(<SavedAssessmentsPanel/>)).toContain('Review &amp; submit');
    record.stage='submitted';useStudioStore.setState({records:[{...record}]});expect(render(<SavedAssessmentsPanel/>)).toBe('');
  });
});
