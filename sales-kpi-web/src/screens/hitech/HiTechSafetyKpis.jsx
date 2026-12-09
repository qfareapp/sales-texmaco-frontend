import React, { useEffect, useState } from 'react';

export default function HiTechSafetyKpis({ request, revision }) {
  const [fy, setFy] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setResult(null); setError('');
    if (!/^\d{4}$/.test(fy)) { setLoading(false); return () => { active = false; }; }
    setLoading(true);
    request(`/safety-kpis?fy=${encodeURIComponent(fy)}`).then(data => { if (active) setResult(data); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fy, request, revision]);
  return <section className="hitech-card hitech-daily-dashboard"><h2>Safety KPIs from HSE</h2>
    <p>Saved HSE mock-drill entries are the source for this view. Periods without an entry are unknown until reporting coverage is confirmed.</p>
    <div className="hitech-filters"><label>Financial year starting in<input type="number" min="1900" max="9998" placeholder="YYYY" value={fy} onChange={e => setFy(e.target.value)} /></label></div>
    {loading && <p role="status">Loading safety KPIs…</p>}{error && <p role="alert">{error}</p>}
    {result && <><p>FY {result.financialYear}–{result.financialYear + 1}: observed drills {result.observedTotal ?? '—'}; {result.monthsWithEntries} of 12 months have saved entries. Reporting coverage and milestone achievement are unconfirmed.</p>
      <div className="table-responsive"><table className="table"><thead><tr><th>Quarter</th><th>Observed drills</th><th>Months with entries</th><th>Source records</th></tr></thead><tbody>{result.quarters.map(q => <tr key={q.quarter}><td>Q{q.quarter}</td><td>{q.observedCount ?? '—'}</td><td>{q.monthsWithEntries} of 3</td><td><details><summary>View monthly sources</summary><ul>{q.months.map(m => <li key={m.period}>{m.period}: {m.value ?? 'No saved entry'}{m.sources.length > 0 && <ul>{m.sources.map(s => <li key={s.id}>{s.date}: {s.value} (record {s.id})</li>)}</ul>}</li>)}</ul></details></td></tr>)}</tbody></table></div>
      <p>Accidents &amp; Injuries KPI: unavailable until Safety approves the incident categories and whether to count incidents or persons.</p></>}
  </section>;
}
