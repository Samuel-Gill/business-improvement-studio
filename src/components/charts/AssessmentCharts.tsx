import {ResponsiveContainer,RadarChart,Radar,PolarGrid,PolarAngleAxis,PolarRadiusAxis,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,Cell,PieChart,Pie,Legend,Scatter,ScatterChart,ZAxis} from 'recharts';
import type {Recommendation,ScoreResult} from '../../types/assessment';
import {DOMAIN_SHORT} from '../../types/assessment';
const chartInk='var(--chart-label)';
const tooltipStyle={backgroundColor:'var(--chart-tooltip-bg)',color:'var(--chart-tooltip-fg)',border:'1px solid var(--chart-tooltip-border)',borderRadius:12};
const palette=['#da6670','#ed9652','#e2bf60','#2aa3a6'];
function BoxTitle({title,desc}:{title:string;desc:string}){return <div className="mb-3"><h3 className="font-bold text-lg text-navy-900 dark:text-white">{title}</h3><p className="muted text-xs mt-1.5 leading-relaxed">{desc}</p></div>;}
export function DomainRadar({data}:{data:ScoreResult}){
  const points=data.domains.map(d=>({label:DOMAIN_SHORT[d.domain]||d.domain,score:d.score??0,available:d.score!==null}));
  if(points.length<3||points.some(p=>!p.available))return <div className="panel p-5 sm:p-6"><BoxTitle title="Assessed capabilities" desc="A radar chart requires scores in at least three included areas. Refer to the domain comparison chart until there is enough scored coverage."/></div>;
  return <div className="panel p-5 sm:p-6 min-w-0"><BoxTitle title="Business capability radar" desc="A wider shape indicates stronger assessed maturity. Only selected domains are shown; unanswered items do not count as scored maturity."/>
    <div className="w-full h-[285px] sm:h-[320px]"><ResponsiveContainer width="100%" height="100%"><RadarChart data={points} outerRadius="65%">
      <PolarGrid stroke="#b5c5d4"/><PolarAngleAxis dataKey="label" tick={{fill:chartInk,fontSize:12,fontWeight:600}}/><PolarRadiusAxis domain={[0,5]} tickCount={6} tick={{fill:chartInk,fontSize:10}} stroke="#c4d3de"/>
      <Radar name="Maturity / 5" dataKey="score" stroke="#2985db" fill="#3a96df" fillOpacity={.26} strokeWidth={2.4}/>
      <Tooltip contentStyle={tooltipStyle} formatter={(v,name,props)=>[(props.payload?.available===false)?'Not assessed':`${Number(v).toFixed(2)} / 5`,name]}/>
    </RadarChart></ResponsiveContainer></div></div>;
}
export function DomainBars({data}:{data:ScoreResult}){
  const points=data.domains.map(d=>({name:DOMAIN_SHORT[d.domain]||d.domain,score:d.score??0,available:d.score!==null}));
  return <div className="panel p-5 sm:p-6 min-w-0"><BoxTitle title="Domain comparison" desc="Weighted domain averages; blank categories have no scored responses."/>
    <div className="w-full h-[285px] sm:h-[320px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={points} layout="vertical" margin={{top:4,right:14,bottom:4,left:14}}>
      <CartesianGrid strokeDasharray="3 4" horizontal={false} stroke="#d4e0eb"/><XAxis type="number" domain={[0,5]} ticks={[0,1,2,3,4,5]} tick={{fill:chartInk,fontSize:11}}/>
      <YAxis dataKey="name" type="category" width={82} tick={{fontSize:12,fill:chartInk,fontWeight:600}} axisLine={false} tickLine={false}/>
      <Tooltip contentStyle={tooltipStyle} formatter={(v,name,props)=>[props.payload?.available===false?'Not assessed':`${Number(v).toFixed(2)} / 5`,name]}/>
      <Bar dataKey="score" name="Maturity" barSize={17} radius={[0,5,5,0]}>{points.map((d,i)=><Cell key={i} fill={d.available?'#2d80ca':'#d2dce6'}/>)}</Bar>
    </BarChart></ResponsiveContainer></div></div>;
}
export function RiskPie({data}:{data:ScoreResult}){
  const entries=Object.entries(data.riskDistribution).map(([name,value],i)=>({name,value,color:palette[i]}));
  return <div className="panel p-5 sm:p-6"><BoxTitle title="Response risk distribution" desc="Question-level gap indicators, not the probability of real-world incidents."/>
    <div className="grid sm:grid-cols-[minmax(0,1fr)_140px] items-center gap-3">
      <div className="h-56"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={entries} dataKey="value" nameKey="name" innerRadius={62} outerRadius={85} paddingAngle={3}>
        {entries.map(e=><Cell key={e.name} fill={e.color}/>)}</Pie><Tooltip contentStyle={tooltipStyle}/></PieChart></ResponsiveContainer></div>
      <div className="space-y-3">{entries.map(e=><div key={e.name} className="flex items-center justify-between gap-3 text-sm"><span className="flex gap-2 items-center"><i className="w-3 h-3 rounded-full inline-block" style={{background:e.color}}/>{e.name}</span><strong>{e.value}</strong></div>)}</div>
    </div></div>;
}
export function PriorityMatrix({recommendations}:{recommendations:Recommendation[]}){
  const n=(v:'High'|'Medium'|'Low')=>({Low:1,Medium:2,High:3})[v];
  const plot=recommendations.slice(0,18).map((r,i)=>({x:n(r.effort)+(i%3-1)*.055,y:n(r.impact)+(Math.floor(i/3)%3-1)*.055,z:r.priority==='Critical'?130:95,name:r.action,priority:r.priority}));
  return <div className="panel p-5 sm:p-6"><BoxTitle title="Impact / effort priority map" desc="Improvement actions plotted by estimated impact and implementation effort. These are planning judgments, not guaranteed outcomes."/>
    <div className="h-64"><ResponsiveContainer width="100%" height="100%"><ScatterChart margin={{left:0,right:20,top:10,bottom:9}}>
      <CartesianGrid strokeDasharray="3 4" stroke="#d4e0eb"/><XAxis type="number" dataKey="x" name="Effort" domain={[.6,3.4]} ticks={[1,2,3]} tickFormatter={v=>({1:'Low',2:'Medium',3:'High'} as Record<number,string>)[v]??''} tick={{fill:chartInk,fontSize:10}}/>
      <YAxis type="number" dataKey="y" name="Impact" domain={[.6,3.4]} ticks={[1,2,3]} tickFormatter={v=>({1:'Low',2:'Medium',3:'High'} as Record<number,string>)[v]??''} tick={{fill:chartInk,fontSize:10}}/>
      <ZAxis dataKey="z" range={[90,160]}/><Tooltip cursor={{strokeDasharray:'3 3'}} formatter={(v,name)=>[typeof v==='number'?v.toFixed(1):v,name]} content={({active,payload})=>active&&payload?.length?<div className="p-3 bg-white dark:bg-navy-900 text-sm max-w-64 border border-slate-200 dark:border-slate-600 rounded-lg shadow-lg"><strong>{plot[payload[0].payload?.index??0]?.priority||payload[0].payload.priority}</strong><p className="mt-1 text-xs">{String(payload[0].payload.name)}</p></div>:null}/>
      <Scatter data={plot} fill="#2d80ca"/>
    </ScatterChart></ResponsiveContainer></div></div>;
}
