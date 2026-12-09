import React, { useEffect, useState } from 'react';

export default function HiTechHseMonthly({ request, revision }) {
  const [month, setMonth] = useState('');
  const [fields, setFields] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let active = true;
    setFields([]); setError('');
    if (!month) { setLoading(false); return () => { active = false; }; }
    setLoading(true);
    request(`/hse-monthly-summary?month=${encodeURIComponent(month)}`).then(data => { if (active) setFields(data.fields); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [month, request, revision]);
  return <section className="hitech-card hitech-daily-dashboard"><h2>Monthly HSE summary</h2><p>Based on saved entries. Enter incident counts only on days when incidents occur. Averages use reported manpower and working-hour days only.</p>
    <div className="hitech-filters"><label>Reporting month<input type="month" value={month} onChange={e => setMonth(e.target.value)} /></label></div>
    {error && <p role="alert">{error}</p>}{loading && <p role="status">Loading monthly summary…</p>}
    {!month && <p>Select a month to view the summary.</p>}
    {!!fields.length && <div className="table-responsive"><table className="table"><thead><tr><th>Workbook requirement</th><th>Monthly calculation</th><th>Result</th><th>Saved days reported</th></tr></thead><tbody>{fields.map(field => <tr key={field.key}><td>{field.name}</td><td>{field.aggregation === 'average' ? 'Average of reported days' : field.aggregation === 'sum' ? 'Total of reported days' : 'Rate definition needed'}</td><td>{field.value === null ? '—' : Number(field.value.toFixed(2)).toLocaleString()}{field.noSavedEntries && <small> (no saved reports)</small>}</td><td>{field.reportedDays}</td></tr>)}</tbody></table></div>}
    {month && <p>First Aid Incident Rate is the number of saved first-aid incidents in the month. An empty result means reporting coverage has not been confirmed; it is not a zero. Enter safe hours for each day, not a running total.</p>}
  </section>;
}
