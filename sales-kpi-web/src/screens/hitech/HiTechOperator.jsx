import React, { useMemo, useState } from 'react';
import './hitech-operator.css';

const dailyInstructions = {
  'hse.employees': ['Employees working on this day', 'Averaged across reported days for the month.'],
  'hse.hours': ['Actual man-hours worked on this day', 'Averaged across reported days for the month.'],
  'hse.safe_hours': ['Safe man-hours achieved on this day', 'Enter only the hours for this day, not a running total.'],
  'hse.first_aid_cases': ['Number of first-aid incidents on this day', 'Enter how many incidents happened on this date. Leave blank if none occurred.'],
};

export default function HiTechOperator({ groups, metrics, records, onSave, busy }) {
  const [groupId, setGroupId] = useState('workforce');
  const [period, setPeriod] = useState('');
  const [date, setDate] = useState('');
  const [values, setValues] = useState({});
  const [message, setMessage] = useState('');
  const lastDay = period ? new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate() : 0;
  const group = groups.find(item => item.id === groupId) || groups[0];
  const visibleFields = group?.fields.filter(field => field.key !== 'hse.first_aid') || [];
  const configured = useMemo(() => new Map(metrics.filter(m => m.sourceKey).map(m => [m.sourceKey, m])), [metrics]);
  const save = async (field) => {
    const metric = configured.get(field.key);
    const inputKey = `${date}:${field.key}`;
    if (!metric || !date || values[inputKey] === undefined || values[inputKey].trim() === '') return;
    setMessage('');
    const ok = await onSave({ metric: metric._id, date, value: values[inputKey] });
    if (ok) { setValues(current => ({ ...current, [inputKey]: '' })); setMessage(`${field.name} saved and included in the dashboard.`); }
  };
  return <div className="hto-shell">
    <div className="hto-heading"><div><span className="hto-kicker">HI-TECH / REPORTING WORKSPACE</span><h2>Daily data entry</h2><p>Choose a month and date, then enter the values for that day.</p></div><div className="hto-unit"><span>UNIT</span><strong>Hi-Tech</strong></div></div>
    <div className="hto-toolbar"><label>Reporting month<input type="month" value={period} onChange={e => { setPeriod(e.target.value); setDate(''); setMessage(''); }} /></label><label>Reporting date<input type="date" value={date} min={period ? `${period}-01` : undefined} max={period ? `${period}-${lastDay}` : undefined} disabled={!period} onChange={e => { setDate(e.target.value.startsWith(period) ? e.target.value : ''); setMessage(''); }} /></label><div><strong>How this works</strong><span>Save each value to update the dashboard.</span></div></div>
    <div className="hto-layout"><nav className="hto-nav" aria-label="Data entry sections">{groups.map(item => <button type="button" key={item.id} className={group?.id === item.id ? 'selected' : ''} onClick={() => { setGroupId(item.id); setMessage(''); }}><span>{item.title}</span><small>{item.source}</small></button>)}</nav>
      {group && <section className="hto-content"><div className="hto-section-head"><div><span className="hto-kicker">{group.source} WORKBOOK</span><h3>{group.title}</h3><p>Enter daily counts and values. For incidents, leave the field blank when none occurred.</p></div><span className="hto-count">{visibleFields.length} fields</span></div>
        {message && <div className="hto-success" role="status">{message}</div>}
        <div className="hto-note">Some KPI and HSE fields overlap. Automatic linking is not yet available; confirm the reporting process before entering both. Percentage definitions require confirmation.</div>
        <div className="hto-fields">{visibleFields.map(field => {
          const metric = configured.get(field.key);
          const inputKey = `${date}:${field.key}`;
          const existing = metric && records.find(r => String(r.metric?._id || r.metric) === metric._id && r.date === date);
          const dailyLabel = dailyInstructions[field.key]?.[0] || field.name;
          const derived = ['kpi.drill_kpi', 'kpi.accident_kpi'].includes(field.key);
          const instruction = dailyInstructions[field.key]?.[1] || (field.key.startsWith('hse.') ? 'Enter the number recorded on this day. No entry is needed if none occurred.' : 'Enter the source value for this day; monthly calculation requires confirmation.');
          return <div className="hto-field" key={field.key}><div className="hto-field-name"><label htmlFor={`field-${field.key}`}>{dailyLabel}</label><small>{instruction}</small><small>{field.source} · {field.unit} · {field.frequency}</small></div><div className="hto-field-control">
            {derived ? <span className="hto-status">Derived from HSE · no manual entry</span> : existing ? <span className="hto-status">{existing.status} · See daily entries</span> : <><input id={`field-${field.key}`} type="number" step="any" aria-label={dailyLabel} value={values[inputKey] ?? ''} disabled={!metric?.active || !date || busy} onChange={e => setValues({ ...values, [inputKey]: e.target.value })} placeholder={metric?.active ? 'Enter value' : 'Not configured'} /><button type="button" disabled={!metric?.active || !date || busy || !values[inputKey]?.trim()} onClick={() => save(field)}>Save</button></>}
          </div></div>;
        })}</div>
        <p className="hto-footer">Values use the source reporting convention. Confirm percentage scale and reporting frequency with the process owner before entry.</p>
      </section>}
    </div>
  </div>;
}
