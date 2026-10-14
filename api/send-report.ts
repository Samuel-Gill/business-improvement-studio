/** The ONLY server-side endpoint. Requires Vercel runtime, Resend and Cloudflare Turnstile. */
import type {VercelRequest,VercelResponse} from '@vercel/node';
import {Resend} from 'resend';
import {z} from 'zod';
import {appConfig} from '../src/config/appConfig';
const schema=z.object({
  submissionId:z.uuid(), token:z.string().min(20).max(2500),
  organizationName:z.string().trim().min(2).max(120),contactPerson:z.string().trim().min(2).max(100),
  contactEmail:z.email(),industry:z.string().max(90),assessmentType:z.enum(['Quick','Detailed']),
  submittedAt:z.iso.datetime(),overallScore:z.number().min(1).max(5).nullable(),
  completion:z.number().min(0).max(100),
  domainScores:z.array(z.object({name:z.string().max(70),score:z.number().min(1).max(5).nullable()})).length(5),
  topImprovements:z.array(z.string().max(260)).max(3),
  pdfBase64:z.string().min(100).max(3500000),assessmentJsonBase64:z.string().min(100).max(800000),consent:z.literal(true)
});
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
export default async function handler(req:VercelRequest,res:VercelResponse){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  // Do not expose the legacy public email path while the authenticated Supabase flow is enabled.
  if(process.env.VITE_SUPABASE_URL||process.env.VITE_SUPABASE_ANON_KEY)
    return res.status(410).json({error:'Use the authenticated Supabase report endpoint.'});
  if(process.env.ALLOWED_ORIGIN){
    const origin=req.headers.origin;
    if(!origin||origin!==process.env.ALLOWED_ORIGIN)return res.status(403).json({error:'Origin not permitted'});
  }
  if(!process.env.RESEND_API_KEY||!process.env.EMAIL_FROM||!process.env.TURNSTILE_SECRET_KEY||appConfig.email.adminEmail.endsWith('@example.com')){
    return res.status(503).json({error:'Report email is not configured. The client can save and retry after setup.'});
  }
  const parsed=schema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'Invalid report submission. Verify required fields and report size.'});
  const p=parsed.data;
  const pdf=Buffer.from(p.pdfBase64,'base64');
  let payloadRecord:{id?:string;company?:{organizationName?:string;contactEmail?:string}};
  try{payloadRecord=JSON.parse(Buffer.from(p.assessmentJsonBase64,'base64').toString('utf8')) as typeof payloadRecord;}
  catch{return res.status(400).json({error:'Assessment JSON attachment is invalid.'});}
  if(payloadRecord.id!==p.submissionId||payloadRecord.company?.organizationName!==p.organizationName||payloadRecord.company?.contactEmail!==p.contactEmail)
    return res.status(400).json({error:'Report and assessment data do not match.'});
  if(pdf.byteLength<200||pdf.byteLength>2_500_000||pdf.subarray(0,5).toString('ascii')!=='%PDF-')
    return res.status(400).json({error:'Report PDF is invalid or exceeds 2.5 MB.'});
  try{
    const siteverify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY,response:p.token}),
      signal:AbortSignal.timeout(8000)
    });
    if(!siteverify.ok)return res.status(503).json({error:'Unable to verify challenge. Please retry.'});
    const challenge=await siteverify.json() as {success?:boolean;hostname?:string};
    if(!challenge.success)return res.status(403).json({error:'Security challenge expired or failed. Please retry.'});
    const from=process.env.EMAIL_FROM;
    const resend=new Resend(process.env.RESEND_API_KEY);
    const safe=escapeHtml;
    const html=`<div style="font-family:Arial,sans-serif;color:#18304a;line-height:1.65;max-width:680px">
      <h1 style="color:#123452">${safe(appConfig.branding.appName)}</h1><p><strong>A new business assessment has been submitted.</strong></p>
      <table style="border-collapse:collapse;width:100%">${[
        ['Organization',p.organizationName],['Contact',p.contactPerson],['Email',p.contactEmail],
        ['Industry',p.industry],['Type',p.assessmentType],['Submitted',p.submittedAt],
        ['Overall maturity',p.overallScore===null?'Not enough data':`${p.overallScore.toFixed(2)} / 5`],
        ['Assessment completion',`${p.completion}%`]
      ].map(([k,v])=>`<tr><td style="border-bottom:1px solid #dbe5ef;padding:7px;font-weight:bold">${safe(k)}</td><td style="border-bottom:1px solid #dbe5ef;padding:7px">${safe(v)}</td></tr>`).join('')}</table>
      <h2>Domain scores</h2><ul>${p.domainScores.map(d=>`<li>${safe(d.name)}: ${d.score===null?'Not assessed':d.score.toFixed(2)+' / 5'}</li>`).join('')}</ul>
      <h2>Priority improvement areas</h2><ol>${p.topImprovements.map(x=>`<li>${safe(x)}</li>`).join('')}</ol>
      <p>The full <strong>administrator report</strong> is attached as a PDF, with a JSON record you can import into the local admin workspace.</p>
      <p style="font-size:13px;color:#5c6f81">Self-reported findings require consultant validation. Treat attachments as confidential.</p></div>`;
    const {data,error}=await resend.emails.send({
      from, to:[appConfig.email.adminEmail],replyTo:p.contactEmail,
      subject:`New Business Assessment — ${p.organizationName}`,
      html, attachments:[{filename:`Business-Assessment-${p.submissionId}.pdf`,content:p.pdfBase64},
        {filename:`Assessment-Data-${p.submissionId}.json`,content:p.assessmentJsonBase64,contentType:'application/json'}]
    },{idempotencyKey:`bis-report-${p.submissionId}`});
    if(error)return res.status(502).json({error:'Email provider declined the report. Please retry later.'});
    if(!data?.id)return res.status(502).json({error:'Email provider did not confirm acceptance.'});
    return res.status(200).json({accepted:true,id:data.id});
  }catch(_err){return res.status(502).json({error:'Email delivery is temporarily unavailable. Your local report is preserved.'});}
}
