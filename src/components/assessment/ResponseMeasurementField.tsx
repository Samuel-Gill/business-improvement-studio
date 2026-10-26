import type {ResponseType} from '../../types/assessment';

interface Props {
  value: ResponseType;
  onConvertToMaturity: () => void;
}

/** New questions use maturity only. Legacy formats are never silently rewritten. */
export function ResponseMeasurementField({value,onConvertToMaturity}: Props){
  if(value!=='maturity')return <div>
    <p className="field-label">Response Measurement</p>
    <div className="mt-1 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
      <p>Legacy measurement: <strong>{value}</strong>. Saving other edits preserves this question's response format.</p>
      <button type="button" className="mt-2 font-semibold text-brand-700 dark:text-sky-300 underline underline-offset-2" onClick={onConvertToMaturity}>Convert to maturity</button>
    </div>
  </div>;
  return <label className="field-label">Response Measurement
    <select className="input" aria-label="Response Measurement" defaultValue="maturity">
      <option value="maturity">maturity</option>
    </select>
  </label>;
}
