/** Presentation-only HR rename. Stable domain IDs and saved assessment data stay unchanged. */
export const HR_DISPLAY_NAME='People & Organization "HR"';

export function assessmentDomainDisplayLabel(id:string,label?:string):string {
  return id==='hr'?HR_DISPLAY_NAME:label||id;
}
