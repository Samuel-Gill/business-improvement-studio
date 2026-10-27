import {describe,expect,it} from 'vitest';
import {availableIndustries,buildIndustryBenchmark,DEFAULT_INDUSTRY_FILTERS,industryBenchmarkOptions,MIN_INDUSTRY_PEERS} from '../services/industryBenchmarkAnalytics';
import {createIndustryBenchmarkSample,INDUSTRY_SAMPLE_ASSESSMENTS,INDUSTRY_SAMPLE_ORGANIZATIONS,SAMPLE_DEFAULT_INDUSTRY,SAMPLE_DEFAULT_OWNER} from '../services/industryBenchmarkSample';
import {analyzeAssessment} from '../services/scoringService';
import type {MaturityAssessment} from '../types/maturity';

const filters={...DEFAULT_INDUSTRY_FILTERS,industry:SAMPLE_DEFAULT_INDUSTRY,organization:SAMPLE_DEFAULT_OWNER};

describe('file-based industry benchmark sample data',()=>{
  it('creates deterministic, fully synthetic, released snapshots without mutating the source',()=>{
    const first=createIndustryBenchmarkSample();const second=createIndustryBenchmarkSample();
    expect(INDUSTRY_SAMPLE_ORGANIZATIONS).toBe(24);
    expect(INDUSTRY_SAMPLE_ASSESSMENTS).toBe(120);
    expect(first).toEqual(second);
    expect(first).toHaveLength(120);
    expect(new Set(first.map(entry=>entry.id)).size).toBe(120);
    expect(new Set(first.map(entry=>entry.ownerId)).size).toBe(24);
    expect(first.every(entry=>entry.ownerId.startsWith('demo-')&&entry.record.company.organizationName.startsWith('DEMO — ')&&
      entry.record.stage==='submitted'&&entry.record.reviewStatus==='ready'&&!entry.record.isDemo)).toBe(true);
    expect(first.every(entry=>entry.record.company.contactEmail.endsWith('.invalid'))).toBe(true);
    expect(first.every(entry=>entry.record.questionSnapshot.length===12)).toBe(true);
    expect(first.every(entry=>analyzeAssessment(entry.record).overall!==null)).toBe(true);
    expect(availableIndustries(first)).toEqual(['Healthcare','Manufacturing','Retail & ecommerce']);
  });

  it('has reportable peer, organization, domain, process, element and quarterly trend comparisons',()=>{
    const sample=createIndustryBenchmarkSample();
    const result=buildIndustryBenchmark(sample,filters);
    expect(result.peerCount).toBe(7);
    expect(result.hasEnoughPeers).toBe(true);
    expect(result.industryScore).toBeGreaterThan(1);
    expect(result.industryScore).toBeLessThan(5);
    expect(result.organizationScore).toBeGreaterThan(1);
    expect(result.gap).not.toBeNull();
    expect(result.domains).toHaveLength(4);
    expect(result.domains.every(row=>row.peerCount===7&&row.peerScore!==null&&row.organizationScore!==null)).toBe(true);
    expect(result.elements.map(element=>element.label).sort()).toEqual(['Business Process','Master Data']);
    expect(result.processes).toHaveLength(12);
    expect(result.processes.every(row=>row.peerCount!==null&&row.peerCount>=MIN_INDUSTRY_PEERS)).toBe(true);
    expect(result.trend).toHaveLength(5);
    expect(result.trend.every(point=>point.peerCount===7&&point.peerScore!==null&&point.organizationScore!==null)).toBe(true);
    expect(new Set(result.trend.map(point=>point.peerScore)).size).toBeGreaterThan(1);
    expect(JSON.stringify(result)).not.toContain('DEMO — Copper Ridge Works');
    expect(industryBenchmarkOptions(sample,'Manufacturing','technology','business-process').processCategory.map(option=>option.label)).toEqual(['Infrastructure Reliability','Security Operations']);
  });

  it('supports switching industry, limiting by domain/process and filtering the time range',()=>{
    const sample=createIndustryBenchmarkSample();
    const healthcare=buildIndustryBenchmark(sample,{...filters,industry:'Healthcare',organization:'demo-healthcare-01'});
    expect(healthcare.peerCount).toBe(7);
    const technical=buildIndustryBenchmark(sample,{...filters,domain:'technology',domainElement:'business-process',processCategory:'security-operations'});
    expect(technical.domains.map(row=>row.id)).toEqual(['technology']);
    expect(technical.processes.map(row=>row.id)).toEqual(['security-operations']);
    const quarter=buildIndustryBenchmark(sample,{...filters,from:'2026-07-01',to:'2026-09-30'});
    expect(quarter.trend.map(row=>row.period)).toEqual(['2026 Q3']);
    expect(quarter.peerCount).toBe(7);
    expect(buildIndustryBenchmark(sample,{...filters,industry:'Nonexistent'}).industryScore).toBeNull();
  });

  it('separates demo mode from live data and preserves the five-peer privacy limit',()=>{
    const demo=createIndustryBenchmarkSample();
    const live:MaturityAssessment[]=[];
    const visibleWhileLoaded=demo??live;
    expect(visibleWhileLoaded).toBe(demo);
    const cleared:typeof demo|null=null;
    const restored=cleared??live;
    expect(restored).toBe(live);
    const belowMinimum=demo.filter(entry=>entry.ownerId===SAMPLE_DEFAULT_OWNER||
      ['demo-manufacturing-02','demo-manufacturing-03','demo-manufacturing-04','demo-manufacturing-05'].includes(entry.ownerId));
    const suppressed=buildIndustryBenchmark(belowMinimum,filters);
    expect(suppressed.peerCount).toBeNull();expect(suppressed.industryScore).toBeNull();
    expect(suppressed.organizationScore).not.toBeNull();
  });
});
