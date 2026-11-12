/**
 * Supabase FunctionsHttpError holds the server response in .context, not in
 * invoke().data. Read that JSON body so administrators see the actionable
 * 503/configuration error instead of only "Edge Function returned a non-2xx".
 * Never include request headers, JWTs, gateway tokens or provider payloads.
 */
type FailurePayload={error?:unknown;results?:unknown};
function resultErrors(value:unknown):string[]{
  if(!Array.isArray(value))return [];
  return value.filter((x):x is {kind:string;error:string}=>Boolean(x)&&typeof x==='object'&&
    typeof x.kind==='string'&&typeof x.error==='string')
    .map(item=>`${item.kind.replaceAll('_',' ')}: ${item.error}`);
}
function getDetail(value:unknown):string|undefined{
  if(!value||typeof value!=='object')return undefined;
  const payload=value as FailurePayload;
  const details=resultErrors(payload.results);
  if(details.length)return details.join('; ');
  if(typeof payload.error==='string'&&payload.error.trim())return payload.error;
  return undefined;
}
export async function describeEdgeFunctionFailure(
  error:unknown,data:unknown,fallback:string,
  options?:{includeHttpStatus?:boolean}
):Promise<string>{
  let detail=getDetail(data);
  let status:number|undefined;
  if(error&&typeof error==='object'&&'context' in error){
    const context=(error as {context?:unknown}).context;
    if(typeof Response!=='undefined'&&context instanceof Response){
      status=context.status;
      const responseData:unknown=await context.clone().json().catch(()=>null);
      detail=getDetail(responseData)||detail;
    }
  }
  if(!detail&&error instanceof Error&&error.message)detail=error.message;
  return `${detail||fallback}${status&&options?.includeHttpStatus!==false?` (HTTP ${status})`:''}`;
}
