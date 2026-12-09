import React from 'react';
import './hitech-dashboard.css';
import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, AreaChart, Area, ComposedChart, PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, RadialBarChart, RadialBar,
  CartesianGrid, XAxis, YAxis, Tooltip, Legend, ReferenceLine, LabelList,
} from 'recharts';

const PALETTE = ['#2563eb', '#0d9488', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];
const GOOD = '#10b981';
const BAD = '#ef4444';

// chart: bar | combo | area | line | targetBar | stacked | donut | grouped | radar | yoy | stackedArea
const sections = [
  { id: 'performance', number: '01', title: 'Operational performance', subtitle: 'Output, delivery and equipment performance across the reporting period.', cards: [
    { title: 'Production output', description: 'Monthly production in tonnes', chart: 'bar', keys: ['kpi.production'] },
    { title: 'Delivery performance', description: 'Total dispatch (bars) against on-time delivery (line)', chart: 'combo', keys: ['kpi.dispatch', 'kpi.delivery'] },
    { title: 'Machine utilisation', description: 'Monthly machine utilisation with source target', chart: 'area', keys: ['kpi.utilisation'] },
    { title: 'Preventive maintenance', description: 'Maintenance compliance by reporting period', chart: 'gaugeBar', keys: ['kpi.maintenance'] },
  ] },
  { id: 'quality', number: '02', title: 'Quality & supplier performance', subtitle: 'Quality outcomes, material efficiency and external provider performance.', cards: [
    { title: 'Internal quality control', description: 'Internal NC control / first-time pass trend', chart: 'area', keys: ['kpi.ftp'] },
    { title: 'External provider performance', description: 'First-pass yield and on-time delivery', chart: 'line', keys: ['kpi.fpy', 'kpi.otd'] },
    { title: 'Scrap generation', description: 'Months above the source target are highlighted in red', chart: 'targetBar', keys: ['kpi.scrap'] },
    { title: 'Customer complaints', description: 'Complaints reported over time', chart: 'bar', keys: ['kpi.customer'], danger: true },
  ] },
  { id: 'safety', number: '03', title: 'Health, safety & environment', subtitle: 'Workforce exposure, safety events and prevention activities from the HSE report.', cards: [
    { title: 'Workforce & working hours', description: 'Average employees (bars) and hours per day (line)', chart: 'combo', keys: ['hse.employees', 'hse.hours'] },
    { title: 'Safe man-hours', description: 'Safe man-hours reported by month', chart: 'area', keys: ['hse.safe_hours'] },
    { title: 'Injuries & first aid', description: 'Monthly mix of injury categories and their share of the period', chart: 'stackedDonut', keys: ['hse.first_aid_cases', 'hse.lost_time', 'hse.minor', 'hse.restricted', 'hse.fatality'] },
    { title: 'Safety observations', description: 'Near misses and unsafe acts reported over time', chart: 'stackedArea', keys: ['hse.near_miss', 'hse.unsafe', 'hse.toolbox'] },
    { title: 'Fire & environmental incidents', description: 'Share of fire, environmental and dangerous occurrences', chart: 'donut', keys: ['hse.fire', 'hse.environment', 'hse.dangerous'] },
    { title: 'Safety activities', description: 'Mock drills and safety committee meetings', chart: 'grouped', keys: ['hse.drills', 'hse.meetings'] },
  ] },
  { id: 'governance', number: '04', title: 'Compliance & improvement', subtitle: 'Regulatory feedback, public complaints and improvement activity.', cards: [
    { title: 'Complaints & compliance', description: 'Regulatory and public complaints by period', chart: 'stacked', keys: ['kpi.regulatory', 'hse.complaints'] },
    { title: 'Continual improvement', description: 'Cumulative improvement initiatives with monthly additions', chart: 'cumulative', keys: ['kpi.improvement'] },
  ] },
  { id: 'historical', number: '05', title: 'Historical comparison', subtitle: 'Compare reporting periods and financial years after source definitions are confirmed.', cards: [
    { title: 'Year-on-year performance', description: 'Compare the selected year with the prior financial year', chart: 'yoy', keys: ['kpi.production', 'hse.employees'] },
    { title: 'Department performance', description: 'Latest value of each parameter as % of its own average (100 = typical)', chart: 'radar', keys: ['kpi.production', 'kpi.delivery', 'kpi.ftp', 'kpi.fpy', 'kpi.maintenance', 'kpi.scrap'] },
  ] },
];

const highlights = [
  { label: 'Production', detail: 'Reported output', icon: '▥', key: 'kpi.production', color: PALETTE[0] },
  { label: 'On-time delivery', detail: 'Delivery performance', icon: '↗', key: 'kpi.delivery', color: PALETTE[1] },
  { label: 'Machine utilisation', detail: 'Equipment performance', icon: '◫', key: 'kpi.utilisation', color: PALETTE[2] },
  { label: 'Customer complaints', detail: 'Quality', icon: '◇', key: 'kpi.customer', color: PALETTE[4], lowerIsBetter: true },
  { label: 'Safe man-hours', detail: 'HSE', icon: '◷', key: 'hse.safe_hours', color: PALETTE[3] },
  { label: 'Lost time injuries', detail: 'HSE', icon: '✚', key: 'hse.lost_time', color: PALETTE[5], lowerIsBetter: true },
];

const fiscalYear = period => { const [year, month] = period.split('-').map(Number); return month >= 4 ? year : year - 1; };
const fmt = (v, unit) => v === null || v === undefined || Number.isNaN(v) ? '—' : `${Number(Number(v).toFixed(2)).toLocaleString()}${unit === '%' ? '%' : unit ? ` ${unit}` : ''}`;
const showValue = point => point ? fmt(point.value, point.unit) : '—';
const compact = v => typeof v === 'number' ? Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(v) : v;
const monthLabel = period => { const [y, m] = period.split('-'); return `${new Date(2024, Number(m) - 1, 1).toLocaleString('en', { month: 'short' })} ${y.slice(2)}`; };

function monthRange(periods) {
  if (!periods.length) return [];
  const sorted = [...periods].sort();
  const [fy, fm] = sorted[0].split('-').map(Number);
  const [ly, lm] = sorted[sorted.length - 1].split('-').map(Number);
  const out = [];
  for (let n = fy * 12 + fm - 1; n <= ly * 12 + lm - 1; n++) out.push(`${Math.floor(n / 12)}-${String(n % 12 + 1).padStart(2, '0')}`);
  return out;
}

function EmptyPlot({ title }) {
  return <div className="ht-plot" role="img" aria-label={`${title}: no data displayed`}>
    <div className="ht-plot-grid" aria-hidden="true"><i /><i /><i /><i /></div>
    <div className="ht-plot-empty"><span className="ht-plot-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4 4v15h16M7 15l4-4 3 2 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span><strong>No source values</strong><span>No workbook data for this selection</span></div>
    <div className="ht-plot-axis" aria-hidden="true"><span>Reporting period</span></div>
  </div>;
}

function Tip({ active, payload, label, units, labelFormat }) {
  if (!active || !payload?.length) return null;
  return <div className="ht-tip"><b>{labelFormat ? labelFormat(label) : label}</b>
    {payload.filter(p => p.value !== null && p.value !== undefined && p.name !== '_cum').map(p => <div key={p.dataKey + p.name}><i style={{ background: p.color || p.fill || p.stroke }} />{p.name}: <strong>{fmt(p.value, units?.[p.dataKey] ?? p.payload?.unit)}</strong></div>)}
  </div>;
}

const gradId = (cardTitle, i) => `g-${cardTitle.replace(/\W/g, '')}-${i}`;
const Defs = ({ id, series }) => <defs>{series.map((s, i) => <linearGradient key={s.key} id={gradId(id, i)} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={s.color} stopOpacity={0.55} /><stop offset="100%" stopColor={s.color} stopOpacity={0.04} /></linearGradient>)}</defs>;
const axes = (units, series, dual) => <>
  <CartesianGrid stroke="#e9eff5" strokeDasharray="3 3" vertical={false} />
  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#718297' }} tickLine={false} axisLine={{ stroke: '#dbe4ee' }} minTickGap={14} />
  <YAxis yAxisId="l" tick={{ fontSize: 10, fill: '#718297' }} tickLine={false} axisLine={false} width={44} tickFormatter={compact} />
  {dual && <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 10, fill: '#718297' }} tickLine={false} axisLine={false} width={40} tickFormatter={compact} />}
</>;

function AnalysisCard({ card, points, allPoints, fy, month }) {
  const keys = card.keys;
  const labelOf = (key, i) => allPoints.find(p => p.sourceKey === key)?.label || key.split('.').pop().replace(/_/g, ' ') || `Series ${i + 1}`;
  const series = keys.map((key, i) => ({ key, name: labelOf(key, i), color: PALETTE[i % PALETTE.length], unit: allPoints.find(p => p.sourceKey === key)?.unit }));
  const units = Object.fromEntries(series.map(s => [s.key, s.unit]));
  const [yoyKey, setYoyKey] = useState(keys[0]);

  const rows = useMemo(() => {
    const mine = points.filter(p => keys.includes(p.sourceKey));
    const map = new Map();
    mine.forEach(p => { const row = map.get(p.period) || { period: p.period }; row[p.sourceKey] = p.value; if (p.targetValue !== undefined && typeof p.targetValue === 'number') row[`${p.sourceKey}:target`] = p.targetValue; map.set(p.period, row); });
    return monthRange([...map.keys()]).map(period => ({ label: monthLabel(period), ...(map.get(period) || { period }) }));
  }, [points, keys]);
  const hasData = rows.some(r => keys.some(k => typeof r[k] === 'number'));
  const targetOf = key => { const t = [...rows].reverse().find(r => typeof r[`${key}:target`] === 'number'); return t ? t[`${key}:target`] : null; };
  const totals = series.map(s => ({ ...s, total: rows.reduce((a, r) => a + (typeof r[s.key] === 'number' ? r[s.key] : 0), 0) }));
  const margin = { top: 10, right: 8, left: -8, bottom: 0 };
  const tip = <Tip units={units} />;
  const legend = <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 4 }} />;

  let body = null;
  if (card.chart === 'yoy') {
    const available = [...new Set(allPoints.filter(p => p.sourceKey === yoyKey).map(p => fiscalYear(p.period)))].sort((a, b) => b - a);
    const currentYear = fy ? Number(fy) : available[0];
    const comparison = currentYear ? Array.from({ length: 12 }, (_, index) => {
      const cm = ((index + 3) % 12) + 1;
      const year = currentYear + (index >= 9 ? 1 : 0);
      const pad = String(cm).padStart(2, '0');
      const cur = allPoints.find(p => p.sourceKey === yoyKey && p.period === `${year}-${pad}`);
      const prev = allPoints.find(p => p.sourceKey === yoyKey && p.period === `${year - 1}-${pad}`);
      return { label: new Date(2024, cm - 1, 1).toLocaleString('en', { month: 'short' }), current: cur?.value ?? null, previous: prev?.value ?? null, unit: cur?.unit || prev?.unit, m: pad };
    }).filter(r => !month || r.m === month) : [];
    if (currentYear && comparison.some(r => r.current !== null || r.previous !== null)) {
      body = <ResponsiveContainer width="100%" height="100%"><ComposedChart data={comparison} margin={margin}>
        <CartesianGrid stroke="#e9eff5" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10 }} tickLine={false} /><YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={44} tickFormatter={compact} /><Tooltip content={<Tip />} />{legend}
        <Bar dataKey="previous" name={`FY ${currentYear - 1}–${currentYear}`} fill="#cbd5e1" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="current" name={`FY ${currentYear}–${currentYear + 1}`} fill={PALETTE[0]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Line dataKey="current" name="Trend" legendType="none" stroke={PALETTE[1]} strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
      </ComposedChart></ResponsiveContainer>;
    }
  } else if (hasData && card.chart === 'radar') {
    const radar = series.map(s => {
      const vals = allPoints.filter(p => p.sourceKey === s.key).map(p => p.value);
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      const latest = [...points.filter(p => p.sourceKey === s.key)].sort((a, b) => b.period.localeCompare(a.period))[0];
      return { subject: s.name, index: avg && latest ? Math.round(latest.value / avg * 100) : null, value: latest?.value, unit: latest?.unit };
    }).filter(r => r.index !== null);
    if (radar.length >= 3) body = <ResponsiveContainer width="100%" height="100%"><RadarChart data={radar} outerRadius="72%"><PolarGrid stroke="#dbe4ee" /><PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: '#51677d' }} /><PolarRadiusAxis tick={{ fontSize: 9 }} angle={90} stroke="#dbe4ee" />
      <Radar name="% of average" dataKey="index" stroke={PALETTE[3]} fill={PALETTE[3]} fillOpacity={0.3} isAnimationActive={false} />
      <Tooltip formatter={(v, _n, item) => [`${v}% of average (latest ${fmt(item.payload.value, item.payload.unit)})`, item.payload.subject]} /></RadarChart></ResponsiveContainer>;
  } else if (hasData && (card.chart === 'donut' || card.chart === 'stackedDonut')) {
    const slices = totals.filter(t => t.total > 0);
    const donut = <PieChart><Pie data={slices} dataKey="total" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={slices.length > 1 ? 3 : 0} cornerRadius={4} isAnimationActive={false}>{slices.map(s => <Cell key={s.key} fill={s.color} />)}</Pie><Tooltip formatter={(v, n) => [Number(v.toLocaleString()), n]} />
      {card.chart === 'donut' && <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="ht-donut-total">{compact(slices.reduce((a, s) => a + s.total, 0))}</text>}</PieChart>;
    if (card.chart === 'donut') {
      body = slices.length ? <div className="ht-split"><ResponsiveContainer width="55%" height="100%">{donut}</ResponsiveContainer><ul className="ht-donut-legend">{totals.map(t => <li key={t.key}><i style={{ background: t.color }} />{t.name}<strong>{t.total.toLocaleString()}</strong></li>)}</ul></div>
        : <div className="ht-allclear">✓ No incidents recorded in the selected period</div>;
    } else {
      body = <div className="ht-split ht-split--wide"><ResponsiveContainer width="62%" height="100%"><BarChart data={rows} margin={margin}>{axes(units, series)}<Tooltip content={tip} />{series.map((s, i) => <Bar key={s.key} yAxisId="l" stackId="a" dataKey={s.key} name={s.name} fill={s.color} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)}</BarChart></ResponsiveContainer>
        {slices.length ? <ResponsiveContainer width="38%" height="100%">{donut}</ResponsiveContainer> : <div className="ht-allclear ht-allclear--sm">✓ No injuries</div>}</div>;
    }
  } else if (hasData && card.chart === 'gaugeBar') {
    const latest = [...rows].reverse().find(r => typeof r[keys[0]] === 'number');
    const v = latest ? latest[keys[0]] : 0;
    const pct = Math.max(0, Math.min(100, units[keys[0]] === '%' || v <= 1.5 ? (v <= 1.5 ? v * 100 : v) : v));
    body = <div className="ht-split"><div className="ht-gauge"><ResponsiveContainer width="100%" height="100%"><RadialBarChart innerRadius="70%" outerRadius="100%" data={[{ name: 'Latest', value: pct, fill: pct >= 85 ? GOOD : pct >= 60 ? '#f59e0b' : BAD }]} startAngle={210} endAngle={-30}><PolarAngleAxis type="number" domain={[0, 100]} tick={false} /><RadialBar background={{ fill: '#eef3f8' }} dataKey="value" cornerRadius={10} isAnimationActive={false} /></RadialBarChart></ResponsiveContainer><div className="ht-gauge-label"><strong>{fmt(v, units[keys[0]])}</strong><span>{latest?.label}</span></div></div>
      <ResponsiveContainer width="62%" height="100%"><BarChart data={rows} margin={margin}>{axes(units, series)}<Tooltip content={tip} /><Bar yAxisId="l" dataKey={keys[0]} name={series[0].name} fill={series[0].color} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></div>;
  } else if (hasData) {
    const dual = card.chart === 'combo' && series.length > 1;
    const Chart = { bar: BarChart, targetBar: BarChart, grouped: BarChart, stacked: BarChart, line: LineChart, area: AreaChart, stackedArea: AreaChart, cumulative: ComposedChart, combo: ComposedChart }[card.chart] || BarChart;
    const cum = card.chart === 'cumulative' ? (() => { let t = 0; return rows.map(r => { t += typeof r[keys[0]] === 'number' ? r[keys[0]] : 0; return { ...r, _cum: t }; }); })() : rows;
    const tgt = card.chart === 'area' || card.chart === 'targetBar' ? targetOf(keys[0]) : null;
    body = <ResponsiveContainer width="100%" height="100%"><Chart data={cum} margin={margin}>
      <Defs id={card.title} series={series} />{axes(units, series, dual)}<Tooltip content={tip} />{series.length > 1 && legend}
      {tgt !== null && <ReferenceLine yAxisId="l" y={tgt} stroke="#f59e0b" strokeDasharray="5 4" label={{ value: `Target ${fmt(tgt, units[keys[0]])}`, position: 'insideTopRight', fontSize: 10, fill: '#b45309' }} />}
      {card.chart === 'bar' && <Bar yAxisId="l" dataKey={keys[0]} name={series[0].name} radius={[5, 5, 0, 0]} isAnimationActive={false}>{cum.map((r, i) => <Cell key={i} fill={card.danger && r[keys[0]] > 0 ? BAD : PALETTE[0]} />)}</Bar>}
      {card.chart === 'targetBar' && <Bar yAxisId="l" dataKey={keys[0]} name={series[0].name} radius={[5, 5, 0, 0]} isAnimationActive={false}>{cum.map((r, i) => <Cell key={i} fill={tgt !== null && r[keys[0]] > tgt ? BAD : GOOD} />)}</Bar>}
      {card.chart === 'grouped' && series.map(s => <Bar key={s.key} yAxisId="l" dataKey={s.key} name={s.name} fill={s.color} radius={[4, 4, 0, 0]} isAnimationActive={false} />)}
      {card.chart === 'stacked' && series.map((s, i) => <Bar key={s.key} yAxisId="l" stackId="s" dataKey={s.key} name={s.name} fill={s.color} radius={i === series.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />)}
      {card.chart === 'line' && series.map(s => <Line key={s.key} yAxisId="l" type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0, fill: s.color }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />)}
      {card.chart === 'area' && <Area yAxisId="l" type="monotone" dataKey={keys[0]} name={series[0].name} stroke={series[0].color} strokeWidth={2.5} fill={`url(#${gradId(card.title, 0)})`} dot={{ r: 2.5, strokeWidth: 0, fill: series[0].color }} connectNulls isAnimationActive={false} />}
      {card.chart === 'stackedArea' && series.map((s, i) => <Area key={s.key} yAxisId="l" type="monotone" stackId="a" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={`url(#${gradId(card.title, i)})`} connectNulls isAnimationActive={false} />)}
      {card.chart === 'cumulative' && <><Area yAxisId="l" type="stepAfter" dataKey="_cum" name="_cum" stroke="none" fill={`url(#${gradId(card.title, 0)})`} isAnimationActive={false} legendType="none" /><Line yAxisId="l" type="stepAfter" dataKey="_cum" name="Cumulative" stroke={series[0].color} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        <Bar yAxisId="l" dataKey={keys[0]} name="Added in month" fill={PALETTE[2]} barSize={10} radius={[3, 3, 0, 0]} isAnimationActive={false} /></>}
      {card.chart === 'combo' && <><Bar yAxisId="l" dataKey={keys[0]} name={series[0].name} fill={series[0].color} radius={[5, 5, 0, 0]} isAnimationActive={false} />
        {series[1] && <Line yAxisId={dual ? 'r' : 'l'} type="monotone" dataKey={keys[1]} name={series[1].name} stroke={series[1].color} strokeWidth={2.5} dot={{ r: 3, strokeWidth: 0, fill: series[1].color }} connectNulls isAnimationActive={false} />}</>}
    </Chart></ResponsiveContainer>;
  }

  const stat = !card.chart.match(/radar|yoy/) && hasData ? series.map(s => { const last = [...rows].reverse().find(r => typeof r[s.key] === 'number'); return last ? { ...s, last } : null; }).filter(Boolean) : [];
  return <article className="ht-analysis-card"><div className="ht-card-top"><div><h4>{card.title}</h4><p>{card.description}</p></div><span className="ht-chart-type">{{ bar: 'COLUMN', targetBar: 'VS TARGET', combo: 'COMBO', area: 'AREA', line: 'TREND', stackedArea: 'STACKED AREA', stacked: 'STACKED', grouped: 'GROUPED', donut: 'DONUT', stackedDonut: 'STACK + DONUT', radar: 'RADAR', yoy: 'YEAR VS YEAR', gaugeBar: 'GAUGE', cumulative: 'CUMULATIVE' }[card.chart]}</span></div>
    {card.chart === 'yoy' && keys.length > 1 && <label className="ht-series-select">Parameter<select value={yoyKey} onChange={e => setYoyKey(e.target.value)}>{series.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}</select></label>}
    {body ? <div className="ht-live-plot">{body}</div> : <EmptyPlot title={card.title} />}
    {stat.length > 0 && <div className="ht-legend">{stat.map(s => <span key={s.key}><i className="ht-dot" style={{ background: s.color }} />{s.name}: <b>{fmt(s.last[s.key], s.unit)}</b><em>({s.last.label})</em></span>)}</div>}
  </article>;
}

function Spark({ data, color }) {
  if (data.length < 2) return <div className="ht-spark" />;
  const id = `sp-${color.slice(1)}`;
  return <div className="ht-spark"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.4} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs><Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>;
}

export default function HiTechDashboard({ request, revision }) {
  const [history, setHistory] = useState({ points: [], batches: [] });
  const [error, setError] = useState('');
  const [fy, setFy] = useState('');
  const [month, setMonth] = useState('');
  const [department, setDepartment] = useState('');
  useEffect(() => {
    let active = true;
    request('/workbook-history').then(data => { if (active) { setHistory(data); const years = data.points.map(p => fiscalYear(p.period)); if (years.length) setFy(old => old || String(Math.max(...years))); } }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [request, revision]);
  const years = useMemo(() => [...new Set(history.points.map(p => fiscalYear(p.period)))].sort((a, b) => b - a), [history.points]);
  const departments = useMemo(() => [...new Set(history.points.map(p => p.department).filter(Boolean))].sort(), [history.points]);
  const ownerPoints = useMemo(() => history.points.filter(p => !department || p.department === department), [history.points, department]);
  const filtered = useMemo(() => history.points.filter(p => (!fy || fiscalYear(p.period) === Number(fy)) && (!month || p.period.slice(5) === month) && (!department || p.department === department)), [history.points, fy, month, department]);
  const series = key => filtered.filter(p => p.sourceKey === key).sort((a, b) => a.period.localeCompare(b.period));
  const latest = key => series(key).slice(-1)[0];
  const targets = [...new Map(filtered.filter(p => p.workbook === 'KPI' && typeof p.targetValue === 'number').sort((a, b) => a.period.localeCompare(b.period)).map(p => [p.sourceKey, p])).values()];
  return <div className="ht-dashboard">
    <div className="ht-intro"><div><div className="ht-overline"><span /> HISTORICAL WORKBOOK VIEW</div><h2>Hi-Tech performance</h2><p>Values imported from the supplied workbooks; separate from saved operational entries.</p></div><div className="ht-unit"><span>MANUFACTURING UNIT</span><strong>Hi-Tech</strong></div></div>
    {error && <p role="alert">{error}</p>}
    <div className="ht-history-filters"><label>Financial year<select value={fy} onChange={e => setFy(e.target.value)}><option value="">All financial years</option>{years.map(y => <option key={y} value={y}>{y}–{y + 1}</option>)}</select></label><label>Month<select value={month} onChange={e => setMonth(e.target.value)}><option value="">All months</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={String(i + 1).padStart(2, '0')}>{new Date(2024, i, 1).toLocaleString('en', { month: 'long' })}</option>)}</select></label><label>Process owner<select value={department} onChange={e => setDepartment(e.target.value)}><option value="">All owners</option>{departments.map(d => <option key={d}>{d}</option>)}</select></label><span>{history.batches.length ? `${history.batches.length} workbook sources loaded` : 'No workbook data imported yet'}</span></div>
    <nav className="ht-section-nav" aria-label="Dashboard sections"><a href="#ht-overview">Overview</a>{sections.map(section => <a key={section.id} href={`#ht-${section.id}`}>{section.title}</a>)}</nav>
    <section id="ht-overview" className="ht-block"><div className="ht-section-heading"><div><span className="ht-section-kicker">AT A GLANCE</span><h3>Performance snapshot</h3><p>Latest available workbook value in the selected period, with trend and change from the previous period.</p></div><span className="ht-empty-badge">Historical workbook</span></div>
      <div className="ht-highlights">{highlights.map(item => {
        const pts = series(item.key); const p = pts[pts.length - 1]; const prev = pts[pts.length - 2];
        const delta = p && prev && prev.value ? (p.value - prev.value) / Math.abs(prev.value) * 100 : null;
        const good = delta === null ? null : (item.lowerIsBetter ? delta <= 0 : delta >= 0);
        return <article className={`ht-highlight ${p ? 'ht-highlight--has-value' : ''}`} key={item.label} style={{ '--accent': item.color }}>
          <div className="ht-highlight-top"><span>{item.label}</span><span className="ht-highlight-icon" aria-hidden="true">{item.icon}</span></div>
          <strong>{showValue(p)}</strong>
          {delta !== null ? <span className={`ht-delta ${good ? 'ht-delta--good' : 'ht-delta--bad'}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs {prev.period}</span> : <span className="ht-delta">&nbsp;</span>}
          <Spark data={pts.map(x => ({ v: x.value }))} color={item.color} />
          <small>{p ? `${p.period} · ${p.sheet} ${p.address}` : 'No source value'}</small></article>;
      })}</div></section>
    <section className="ht-block ht-targets"><div className="ht-section-heading"><div><span className="ht-section-kicker">PERFORMANCE MANAGEMENT</span><h3>Reported values & source targets</h3><p>Workbook targets may cover a different period from the monthly value; achievement is not evaluated until the target basis is confirmed.</p></div></div><div className="ht-empty-table table-responsive"><table className="table"><thead><tr><th>Parameter</th><th>Process owner</th><th>Value period</th><th>Actual</th><th>Source target</th><th>Source</th></tr></thead><tbody>{targets.map(p => <tr key={p.sourceKey}><td>{p.label}</td><td>{p.department}</td><td>{p.period}</td><td>{showValue(p)}</td><td>{p.targetDisplayed}</td><td>{p.sheet} {p.address} / {p.targetAddress}</td></tr>)}</tbody></table>{!targets.length && <div className="ht-table-empty">No source targets available.</div>}</div></section>
    {sections.map(section => <section className="ht-block" id={`ht-${section.id}`} key={section.id}><div className="ht-section-heading"><div><span className="ht-section-kicker">{section.number} / ANALYSIS</span><h3>{section.title}</h3><p>{section.subtitle}</p></div></div><div className="ht-analysis-grid">{section.cards.map(card => <AnalysisCard key={card.title} card={card} points={filtered} allPoints={ownerPoints} fy={fy} month={month} />)}</div></section>)}
    <p className="ht-footnote">Historical workbook values are shown as reported and are not saved operational entries. HSE workbook records have no process owner assigned, so they are excluded when an owner filter is selected. The KPI 2026–27 sheet title conflicts with its month headings; these charts use the month headings. The HSE workbook uses toolbox talks in earlier years and unsafe acts in later years; their comparability requires confirmation. Percentages are normalized only when their source cells use percentage formatting.</p>
  </div>;
}
