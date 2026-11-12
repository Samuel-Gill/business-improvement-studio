/** Visible reasons why a Company Administrator cannot send the final assessment.
 * The database remains authoritative for permissions and submission rules.
 */
export function companySubmissionBlockers({totalSections,submittedSections,profileSaved,authorized}:{
 totalSections:number;submittedSections:number;profileSaved:boolean;authorized:boolean;
}):string[]{
 const reasons:string[]=[];
 if(totalSections===0)reasons.push('No department sections have been assigned to this assessment yet.');
 else if(submittedSections<totalSections){
  const remaining=totalSections-submittedSections;
  reasons.push(`${remaining} department ${remaining===1?'section still needs':'sections still need'} to be submitted.`);
 }
 if(!profileSaved)reasons.push('Complete and save your Organization Profile, including the authorization checkbox.');
 else if(!authorized)reasons.push('Open your Organization Profile, check the authorization box, and save it to approve the company submission.');
 return reasons;
}
