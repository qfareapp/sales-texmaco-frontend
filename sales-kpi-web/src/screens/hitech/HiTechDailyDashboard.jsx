import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';

export default function HiTechDailyDashboard({ metrics, request, revision }) {
  const [mode, setMode] = useState('month');
  const [date, setDate] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [metric, setMetric] = useState('');
  const [data, setData] = useState({ records: [], truncated: false });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const params = useMemo(() => {
    const values = new URLSearchParams();
    if (mode === 'date' && date) values.set('date', date);
    if (mode === 'month' && month) values.set('month', month);
    if (mode === 'year' && /^\d{4}$/.test(year)) values.set('year', year);
    if (metric) values.set('metric', metric);
    return values.toString();
  }, [mode, date, month, year, metric]);
  useEffect(() => {
    let active = true;
    setError(''); setLoading(true); setData({ records: [], truncated: false });
    request(`/daily-dashboard?${params}`).then(result => { if (active) setData(result); }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params, request, revision]);
  const chart = [...data.records].reverse().map(r => ({ date: r.date, value: r.value }));
  return <section className="hitech-card hitech-daily-dashboard"><h2>Saved daily reporting</h2><p>View saved daily entries by date, month or year. The HSE monthly summary above applies the relevant averaging and totaling rules.</p>
    <div className="hitech-filters"><label>Filter by<select value={mode} onChange={e => setMode(e.target.value)}><option value="all">All dates</option><option value="date">Date</option><option value="month">Month</option><option value="year">Year</option></select></label>
      {mode === 'date' && <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
      {mode === 'month' && <label>Month<input type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>}
      {mode === 'year' && <label>Year<input type="number" min="1900" max="9999" placeholder="YYYY" value={year} onChange={e => setYear(e.target.value)} /></label>}
      <label>Parameter<select value={metric} onChange={e => setMetric(e.target.value)}><option value="">All parameters</option>{metrics.map(m => <option key={m._id} value={m._id}>{m.name}</option>)}</select></label>
    </div>
    {error && <p role="alert">{error}</p>}{loading && <p role="status">Loading saved entries…</p>}{data.truncated && <p>Showing the latest 1,000 entries. Narrow the filters to see older records.</p>}
    {metric && chart.length > 0 && <div style={{ width: '100%', height: 260 }}><ResponsiveContainer><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><Tooltip /><Line type="linear" dataKey="value" name="Reported value" stroke="#2563eb" /></LineChart></ResponsiveContainer></div>}
    {!metric && <p>Select a parameter to show its daily trend.</p>}
    <div className="table-responsive"><table className="table"><thead><tr><th>Date</th><th>Parameter</th><th>Department</th><th>Value</th><th>Entered by</th></tr></thead><tbody>{data.records.map(r => <tr key={r._id}><td>{r.date}</td><td>{r.metric?.name || 'Unavailable'}</td><td>{r.metric?.department}</td><td>{r.value} {r.metric?.unit}</td><td>{r.createdBy}</td></tr>)}</tbody></table></div>
    {!loading && !error && !data.records.length && <p>No saved daily entries match the selected filters.</p>}
  </section>;
}
