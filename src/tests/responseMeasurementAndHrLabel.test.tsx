import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ResponseMeasurementField} from '../components/assessment/ResponseMeasurementField';
import {HR_DISPLAY_NAME,assessmentDomainDisplayLabel} from '../services/assessmentDomainDisplay';

const noop=()=>{};

describe('question editor response measurement',()=>{
  it('offers maturity as the only dropdown option',()=>{
    const html=renderToStaticMarkup(<ResponseMeasurementField value="maturity" onConvertToMaturity={noop}/>);
    expect(html).toContain('Response Measurement');
    expect(html.match(/<option\b/g)).toHaveLength(1);
    expect(html).toContain('value="maturity"');
  });
  it('preserves legacy formats until explicitly converted',()=>{
    const html=renderToStaticMarkup(<ResponseMeasurementField value="agreement" onConvertToMaturity={noop}/>);
    expect(html).toContain('Legacy measurement:');
    expect(html).toContain('agreement');
    expect(html).toContain('Convert to maturity');
    expect(html).not.toContain('<select');
  });
});

describe('HR domain UI title',()=>{
  it('adds quoted HR to previous and new HR labels',()=>{
    expect(HR_DISPLAY_NAME).toBe('People & Organization "HR"');
    expect(assessmentDomainDisplayLabel('hr','People & Organization')).toBe(HR_DISPLAY_NAME);
    expect(assessmentDomainDisplayLabel('hr',HR_DISPLAY_NAME)).toBe(HR_DISPLAY_NAME);
  });
  it('leaves other and custom domain labels alone',()=>{
    expect(assessmentDomainDisplayLabel('legal','Legal & Compliance')).toBe('Legal & Compliance');
    expect(assessmentDomainDisplayLabel('custom','My Custom Area')).toBe('My Custom Area');
  });
});
