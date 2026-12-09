import React, { useCallback, useEffect, useState } from 'react';
import { API_ROOT } from '../../config/apiBase';
import './hitech.css';
import HiTechDashboard from './HiTechDashboard';
import HiTechOperator from './HiTechOperator';
import HiTechDailyDashboard from './HiTechDailyDashboard';
import HiTechHseMonthly from './HiTechHseMonthly';
import HiTechSafetyKpis from './HiTechSafetyKpis';

const emptyMetric = { name: '', unit: '', department: '', frequency: 'monthly', source: '', calculationMethod: 'direct', numeratorLabel: '', denominatorLabel: '' };
const emptyEntry = { metric: '', period: '', value: '', numerator: '', denominator: '', remarks: '' };
export default function HiTechPage() {
  const [metrics, setMetrics] = useState([]);
  const [records, setRecords] = useState([]);
  const [dailyRecords, setDailyRecords] = useState([]);
  const [dailyRevision, setDailyRevision] = useState(0);
  const [editingDaily, setEditingDaily] = useState(null);
  const [dailyValue, setDailyValue] = useState('');
  const [workbookGroups, setWorkbookGroups] = useState([]);
  const [setupMessage, setSetupMessage] = useState('');
  const [target, setTarget] = useState({ metric: '', effectiveFrom: '', value: '', direction: 'higher' });
  const [metric, setMetric] = useState(emptyMetric);
  const [entry, setEntry] = useState(emptyEntry);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const username = localStorage.getItem('username');
  const role = localStorage.getItem('role');
  const isManager = true;
  const canEnter = true;
  const selectedMetric = metrics.find(item => item._id === entry.metric);
  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_ROOT}/hitech${path}`, { ...options, headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Request failed');
    return data;
  }, []);
  const refresh = useCallback(async () => {
    const [m, r, groups, daily] = await Promise.all([request('/metrics'), request('/submissions'), request('/workbook-fields'), request('/daily')]);
    setMetrics(m); setRecords(r); setWorkbookGroups(groups); setDailyRecords(daily); setDailyRevision(n => n + 1);
  }, [request]);
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, [refresh]);
  const run = async (task) => {
    setBusy(true); setError('');
    try { await task(); await refresh(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const saveMetric = (event) => { event.preventDefault(); run(async () => { await request('/metrics', { method: 'POST', body: JSON.stringify(metric) }); setMetric(emptyMetric); }); };
  const saveTarget = (event) => { event.preventDefault(); run(async () => { await request('/targets', { method: 'POST', body: JSON.stringify(target) }); setTarget({ metric: '', effectiveFrom: '', value: '', direction: 'higher' }); }); };
  const setupWorkbook = () => run(async () => { const result = await request('/workbook-fields/setup', { method: 'POST' }); setSetupMessage(`${result.created} parameters created. ${result.total} workbook fields available.`); });
  const saveWorkbookEntry = async (payload) => {
    setBusy(true); setError('');
    try { await request('/daily', { method: 'POST', body: JSON.stringify(payload) }); await refresh(); return true; }
    catch (e) { setError(e.message); return false; }
    finally { setBusy(false); }
  };
  const saveEntry = (event) => { event.preventDefault(); run(async () => {
    await request(editing ? `/submissions/${editing}` : '/submissions', { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(entry) });
    setEntry(emptyEntry); setEditing(null);
  }); };
  const saveDailyEdit = (id) => run(async () => {
    await request(`/daily/${id}`, { method: 'PATCH', body: JSON.stringify({ value: dailyValue }) });
    setEditingDaily(null); setDailyValue('');
  });
  return <div className="hitech">
    <header><p className="hitech-eyebrow">TEXMACO · HI-TECH</p><h1>Hi-Tech reporting</h1><p>Enter daily data and view the updated dashboard.</p></header>
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {isManager && <HiTechDashboard request={request} revision={dailyRevision} />}
    {isManager && <HiTechSafetyKpis request={request} revision={dailyRevision} />}
    {isManager && <HiTechHseMonthly request={request} revision={dailyRevision} />}
    {isManager && <HiTechDailyDashboard metrics={metrics} request={request} revision={dailyRevision} />}
    {isManager && <section className="hitech-card hto-setup"><h2>Workbook field setup</h2><p>Create reporting parameters from the HSE and KPI field labels. This does not import historical values or targets, and existing workbook parameters are preserved.</p><button disabled={busy} type="button" onClick={setupWorkbook}>Set up workbook fields</button>{setupMessage && <p role="status">{setupMessage}</p>}</section>}
    {canEnter && <HiTechOperator groups={workbookGroups} metrics={metrics} records={dailyRecords} onSave={saveWorkbookEntry} busy={busy} />}
    <section className="hitech-card hitech-daily-list"><h2>Daily entries</h2><p>Showing up to 500 recent daily entries. Saved entries appear in the dashboard.</p>
      <div className="table-responsive"><table className="table"><thead><tr><th>Date</th><th>Parameter</th><th>Value</th><th>Status</th><th>Entered by</th><th>Actions</th></tr></thead><tbody>{dailyRecords.map(r => <tr key={r._id}><td>{r.date}</td><td>{r.metric?.name || 'Unavailable'}</td><td>{editingDaily === r._id ? <input type="number" step="any" aria-label="Edit daily value" value={dailyValue} onChange={e => setDailyValue(e.target.value)} /> : <>{Number(r.value.toFixed(4))} {r.metric?.unit}</>}</td><td>{r.status}</td><td>{r.createdBy}</td><td>{r.reviewNote || r.reviewedBy || '—'}</td><td>
        {r.createdBy === username && (editingDaily === r._id ? <><button className="small" disabled={busy || dailyValue.trim() === ''} onClick={() => saveDailyEdit(r._id)}>Save</button> <button className="small secondary" onClick={() => setEditingDaily(null)}>Cancel</button></> : <><button className="small" disabled={busy} onClick={() => { setEditingDaily(r._id); setDailyValue(String(r.value)); }}>Edit</button></>)}
      </td></tr>)}</tbody></table></div>{!dailyRecords.length && <p>No daily entries yet.</p>}
    </section>
    <div className="hitech-grid">
      {isManager && <>
      <section className="hitech-card"><h2>Reporting parameter</h2><p>Add a verified parameter from the source workbook.</p>
        <form onSubmit={saveMetric} className="hitech-form">
          <label>Name<input required maxLength="200" value={metric.name} onChange={e => setMetric({ ...metric, name: e.target.value })} /></label>
          <label>Unit<input required maxLength="50" value={metric.unit} onChange={e => setMetric({ ...metric, unit: e.target.value })} /></label>
          <label>Department<input required maxLength="100" value={metric.department} onChange={e => setMetric({ ...metric, department: e.target.value })} /></label>
          <label>Frequency<select value={metric.frequency} onChange={e => setMetric({ ...metric, frequency: e.target.value })}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="half-yearly">Half-yearly</option><option value="annual">Annual</option></select></label>
          <label>Source reference<input maxLength="300" placeholder="Workbook, sheet and cell" value={metric.source} onChange={e => setMetric({ ...metric, source: e.target.value })} /></label>
          <label>Approved calculation<select value={metric.calculationMethod} onChange={e => setMetric({ ...metric, calculationMethod: e.target.value })}><option value="direct">Direct entry</option><option value="percentage">Numerator ÷ denominator × 100</option></select></label>
          {metric.calculationMethod === 'percentage' && <><label>Numerator label<input required maxLength="100" value={metric.numeratorLabel} onChange={e => setMetric({ ...metric, numeratorLabel: e.target.value })} /></label><label>Denominator label<input required maxLength="100" value={metric.denominatorLabel} onChange={e => setMetric({ ...metric, denominatorLabel: e.target.value })} /></label></>}
          <button disabled={busy}>Add parameter</button>
        </form>
      </section>
      <section className="hitech-card"><h2>Set target</h2><p>Use a target confirmed by the process owner.</p>
        <form onSubmit={saveTarget} className="hitech-form">
          <label>Parameter<select required value={target.metric} onChange={e => setTarget({ ...target, metric: e.target.value })}><option value="">Select a parameter</option>{metrics.filter(m => m.active).map(m => <option key={m._id} value={m._id}>{m.name} ({m.unit})</option>)}</select></label>
          <label>Effective from<input type="month" required value={target.effectiveFrom} onChange={e => setTarget({ ...target, effectiveFrom: e.target.value })} /></label>
          <label>Target value<input type="number" step="any" required value={target.value} onChange={e => setTarget({ ...target, value: e.target.value })} /></label>
          <label>Performance direction<select value={target.direction} onChange={e => setTarget({ ...target, direction: e.target.value })}><option value="higher">Higher is better</option><option value="lower">Lower is better</option><option value="exact">Exact target</option></select></label>
          <button disabled={busy}>Add target</button>
        </form>
      </section>
      </>}
      {canEnter && editing &&
      <section className="hitech-card"><h2>{editing ? 'Edit submission' : 'New submission'}</h2><p>Save the corrected source value.</p>
        <form onSubmit={saveEntry} className="hitech-form">
          <label>Parameter<select required disabled={!!editing} value={entry.metric} onChange={e => setEntry({ ...entry, metric: e.target.value })}><option value="">Select a parameter</option>{metrics.filter(m => m.active && !['kpi.drill_kpi', 'kpi.accident_kpi'].includes(m.sourceKey)).map(m => <option key={m._id} value={m._id}>{m.name} ({m.unit})</option>)}</select></label>
          <label>Reporting month<input type="month" required disabled={!!editing} value={entry.period} onChange={e => setEntry({ ...entry, period: e.target.value })} /></label>
          {selectedMetric?.calculationMethod === 'percentage' ? <><label>{selectedMetric.numeratorLabel}<input type="number" step="any" required value={entry.numerator} onChange={e => setEntry({ ...entry, numerator: e.target.value })} /></label><label>{selectedMetric.denominatorLabel}<input type="number" step="any" min="0.0000000001" required value={entry.denominator} onChange={e => setEntry({ ...entry, denominator: e.target.value })} /></label><p>Result is calculated by the server when saved.</p></> : <label>Actual value<input type="number" step="any" required value={entry.value} onChange={e => setEntry({ ...entry, value: e.target.value })} /></label>}
          <label>Remarks<textarea maxLength="2000" value={entry.remarks} onChange={e => setEntry({ ...entry, remarks: e.target.value })} /></label>
          <div><button disabled={busy}>Save</button>{editing && <button type="button" className="secondary" onClick={() => { setEditing(null); setEntry(emptyEntry); }}>Cancel</button>}</div>
        </form>
      </section>}
    </div>
    <section className="hitech-card"><h2>Monthly entries</h2><p>Showing up to 200 recent records.</p>
      <div className="table-responsive"><table className="table"><thead><tr><th>Parameter</th><th>Period</th><th>Value</th><th>Status</th><th>Entered by</th><th>Actions</th></tr></thead><tbody>
        {records.map(r => <tr key={r._id}><td>{r.metric?.name || 'Unavailable'}{r.calculationSnapshot?.method === 'percentage' && <div><small>{r.calculationSnapshot.numeratorLabel}: {r.rawInputs?.numerator}; {r.calculationSnapshot.denominatorLabel}: {r.rawInputs?.denominator}</small></div>}</td><td>{r.period}</td><td>{Number(r.value.toFixed(4))} {r.metric?.unit}</td><td>{r.status}</td><td>{r.createdBy}</td><td>{r.reviewNote || r.reviewedBy || '—'}</td><td>
          {r.createdBy === username && <><button className="small" disabled={busy} onClick={() => { setEditing(r._id); setEntry({ metric: r.metric?._id, period: r.period, value: r.value, numerator: r.rawInputs?.numerator ?? '', denominator: r.rawInputs?.denominator ?? '', remarks: r.remarks || '' }); }}>Edit</button></>}
        </td></tr>)}
      </tbody></table></div>{!records.length && <p>No submissions yet.</p>}
    </section>
  </div>;
}
