import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Printer, Sparkles } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { Spinner, money } from '../components/ui.jsx';
import { PageHead } from '../components/ResourcePage.jsx';
import { axis, tip } from './Dashboard.jsx';

const csv = (name, rows) => { if (!rows.length) return; const k = Object.keys(rows[0]); const body = [k.join(','), ...rows.map((r) => k.map((c) => `"${String(r[c]).replace(/"/g, '""')}"`).join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = `${name}.csv`; a.click(); };
const Chart = ({ title, children, action }) => <div className="card spot"><div className="row sp"><h3 className="h3">{title}</h3>{action}</div>{children}</div>;

// mode: 'all' (occupancy & revenue) | 'amenity' | 'food' | 'forecast'
export default function Reports({ mode = 'all' }) {
  const { user } = useAuth(); const { hotels } = useHotels(); const [hotel, setHotel] = useState(''); const [d, setD] = useState(null);
  useEffect(() => { setD(null); api.analytics(hotel).then(setD); }, [hotel]);
  const T = { all: ['Reports & analytics', 'Occupancy and revenue performance.'], amenity: ['Amenity usage & revenue', 'Pool, gym, game zone and more: usage, revenue and peak hours.'], food: ['Restaurant & cafe sales', 'Sales, popular dishes and food revenue.'], forecast: ['Demand forecast & pricing insights', 'Next 14 days, based on confirmed bookings plus weekend demand.'] }[mode];
  const exp = <button className="btn sm" onClick={() => csv(mode, mode === 'amenity' ? d.amenityUsage : mode === 'food' ? d.topDishes : mode === 'forecast' ? d.forecast : d.revenue7)}><Download size={14} />Excel/CSV</button>;
  return (
    <>
      <PageHead title={T[0]} sub={T[1]}>
        {user.role === 'admin' && <select className="input" style={{ width: 'auto' }} value={hotel} onChange={(e) => setHotel(e.target.value)} aria-label="Hotel"><option value="">All hotels</option>{hotels.map((h) => <option key={h._id} value={h._id}>{h.name}</option>)}</select>}
        <button className="btn" onClick={() => window.print()}><Printer size={16} />Print / PDF</button>
      </PageHead>
      {!d ? <Spinner /> : <div className="cols">
        {mode === 'all' && <>
          <Chart title="Revenue (daily)" action={exp}><ResponsiveContainer width="100%" height={270}><BarChart data={d.revenue7}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={50} tickFormatter={(v) => Math.round(v / 1000) + 'k'} /><Tooltip {...tip} formatter={(v) => money(v)} /><Bar dataKey="revenue" fill="#14203a" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></Chart>
          <Chart title="Occupancy % (daily)"><ResponsiveContainer width="100%" height={270}><LineChart data={d.revenue7}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={40} domain={[0, 100]} /><Tooltip {...tip} /><Line dataKey="occupancy" stroke="#2f8f5b" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></Chart></>}
        {mode === 'amenity' && <>
          <Chart title="Revenue by amenity" action={exp}><ResponsiveContainer width="100%" height={290}><BarChart data={d.amenityUsage} layout="vertical"><XAxis type="number" {...axis} tickFormatter={(v) => Math.round(v / 1000) + 'k'} /><YAxis type="category" dataKey="name" {...axis} width={140} /><Tooltip {...tip} formatter={(v) => money(v)} /><Bar dataKey="revenue" fill="#14203a" radius={[0, 8, 8, 0]} /></BarChart></ResponsiveContainer></Chart>
          <Chart title="Peak hours (bookings per hour)"><ResponsiveContainer width="100%" height={290}><BarChart data={d.peakHours}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="hour" {...axis} /><YAxis {...axis} width={30} allowDecimals={false} /><Tooltip {...tip} /><Bar dataKey="count" fill="#c99a45" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></Chart></>}
        {mode === 'food' && <>
          <Chart title="Daily food sales" action={exp}><ResponsiveContainer width="100%" height={270}><BarChart data={d.foodSales7}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={50} tickFormatter={(v) => Math.round(v / 1000) + 'k'} /><Tooltip {...tip} formatter={(v) => money(v)} /><Bar dataKey="sales" fill="#2f8f5b" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></Chart>
          <Chart title="Popular dishes"><div className="stack" style={{ gap: 10 }}>{d.topDishes.map((x, i) => <div key={x.name}><div className="row sp"><span>{i + 1}. {x.name}</span><span className="muted">{x.qty} sold · {money(x.revenue)}</span></div><div style={{ height: 6, borderRadius: 9, background: 'rgba(43,33,24,.08)', marginTop: 5 }}><div style={{ width: `${(x.qty / d.topDishes[0].qty) * 100}%`, height: '100%', borderRadius: 9, background: 'linear-gradient(90deg,#14203a,#c99a45)' }} /></div></div>)}</div></Chart></>}
        {mode === 'forecast' && <>
          <Chart title="Forecast occupancy (14 days)" action={exp}><ResponsiveContainer width="100%" height={290}><LineChart data={d.forecast}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={40} domain={[0, 100]} /><Tooltip {...tip} /><Line dataKey="pct" name="Forecast %" stroke="#14203a" strokeWidth={3} dot={{ r: 3 }} /><Line dataKey="booked" name="Booked %" stroke="#c99a45" strokeWidth={2} strokeDasharray="5 5" dot={false} /></LineChart></ResponsiveContainer></Chart>
          <Chart title="Pricing insight"><p className="display gold" style={{ fontSize: '3rem', lineHeight: 1 }}>{d.forecastAvg}%</p><p className="muted">average forecast occupancy</p><div className="row" style={{ marginTop: 16, alignItems: 'flex-start' }}><Sparkles className="gold" size={20} /><p>{d.insight}</p></div></Chart></>}
      </div>}
    </>
  );
}
