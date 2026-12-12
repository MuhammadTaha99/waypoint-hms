import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { AlertTriangle, BedDouble, CalendarCheck, CheckCircle2, ClipboardList, Clock, DoorOpen, Hammer, LogIn, LogOut, Package, Percent, Star, TrendingUp, UtensilsCrossed, Wallet, Users, ConciergeBell, Sparkles } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useHotels } from '../context/HotelContext.jsx';
import { Badge, Empty, Spinner, StatCard, money, dateFmt } from '../components/ui.jsx';
import { PageHead } from '../components/ResourcePage.jsx';

export const COLORS = ['#14203a', '#2f8f5b', '#c99a45', '#c0392b', '#667085', '#98681b'];
export const tip = { contentStyle: { background: '#fff', border: '1px solid rgba(43,33,24,.15)', borderRadius: 12, color: '#14203a' }, itemStyle: { color: '#14203a' }, labelStyle: { color: '#14203a' } };
export const axis = { stroke: '#667085', fontSize: 12, tickLine: false, axisLine: false };
const n = (v) => Math.round(v).toLocaleString('en-PK'); const pct = (v) => Math.round(v) + '%'; const m = (v) => 'Rs ' + Math.round(v).toLocaleString('en-PK');

const STATS = {
  admin: [[Percent, 'Occupancy', 'occupancyPct', pct], [Wallet, 'Revenue this month', 'revenueMonth', m], [CalendarCheck, 'All bookings', 'bookings', n], [Users, 'In-house guests', 'inHouse', n], [Hammer, 'Open maintenance', 'openIssues', n], [Star, 'Guest rating (verified reviews)', 'rating', (v) => (v ? v.toFixed(1) : '—')]],
  manager: [[Percent, 'Occupancy today', 'occupancyPct', pct], [Wallet, 'Revenue today', 'revenueToday', m], [TrendingUp, 'Revenue this month', 'revenueMonth', m], [AlertTriangle, 'Pending approvals', 'pendingApprovals', n], [UtensilsCrossed, 'Food sales', 'foodSales', m], [Star, 'Guest rating (verified reviews)', 'rating', (v) => (v ? v.toFixed(1) : '—')]],
  receptionist: [[LogIn, 'Arrivals today', 'arrivals', n], [LogOut, 'Departures today', 'departures', n], [Users, 'In-house', 'inHouse', n], [BedDouble, 'Rooms available', 'available', n], [ConciergeBell, 'Open service requests', 'openServices', n], [UtensilsCrossed, 'Orders in progress', 'openOrders', n]],
  housekeeping: [[Clock, 'Pending tasks', 'pendingTasks', n], [ClipboardList, 'In progress', 'activeTasks', n], [CheckCircle2, 'Completed', 'doneTasks', n], [BedDouble, 'Dirty rooms', 'dirty', n], [Hammer, 'Open issues', 'openIssues', n], [Package, 'Low stock items', 'lowStock', n]],
};
const Panel = ({ title, icon: I, children }) => <div className="card spot"><h3 className="h3">{I && <I size={17} className="gold" />}{title}</h3>{children}</div>;

export default function Dashboard() {
  const { user } = useAuth(); const { hotels, byId } = useHotels(); const [hotel, setHotel] = useState(''); const [d, setD] = useState(null); const [tasks, setTasks] = useState([]); const [err, setErr] = useState('');
  // Live numbers: loaded on open, then refreshed every 5 seconds, when the tab regains focus, so a new booking shows up at once.
  useEffect(() => {
    let alive = true;
    const load = () => { api.analytics(hotel).then((x) => { if (alive) { setD(x); setErr(''); } }).catch((e) => alive && setErr(e.message)); if (user.role === 'housekeeping') api.list('tasks').then((x) => alive && setTasks(x)).catch(() => {}); };
    setD(null); load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 5000);
    const vis = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('focus', load);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', load); };
  }, [hotel, user.role]);
  const role = user.role; const t = d?.totals;
  const title = role === 'admin' ? 'Admin dashboard' : role === 'manager' ? 'Manager dashboard' : role === 'receptionist' ? "Today's front desk" : "Today's housekeeping";
  return (
    <>
      <PageHead title={title} sub={role === 'admin' ? 'Live overview across the Waypoint network. Updates by itself every few seconds.' : `${byId[user.hotel]?.name || 'Your hotel'} · ${dateFmt(new Date())}`}>
        {role === 'admin' && <select className="input" style={{ width: 'auto' }} value={hotel} onChange={(e) => setHotel(e.target.value)} aria-label="Hotel"><option value="">All hotels</option>{hotels.map((h) => <option key={h._id} value={h._id}>{h.name} · {h.city}</option>)}</select>}
      </PageHead>
      {err && <p className="err">{err}</p>}
      {!d ? <Spinner /> : <div className="stack" style={{ gap: 20 }}>
        <div className="stats">{STATS[role].map(([I, label, key, f], i) => <StatCard key={key} i={i} icon={I} label={label} value={t[key]} format={f} />)}</div>
        <div className="cols">
          {(role === 'admin' || role === 'manager') && <Panel title="Revenue & occupancy · last 7 days" icon={TrendingUp}><ResponsiveContainer width="100%" height={250}><AreaChart data={d.revenue7}><defs><linearGradient id="gv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14203a" stopOpacity={.5} /><stop offset="1" stopColor="#14203a" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={48} tickFormatter={(v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v)} /><Tooltip {...tip} formatter={(v) => m(v)} /><Area type="monotone" dataKey="revenue" name="Revenue" stroke="#14203a" strokeWidth={2.5} fill="url(#gv)" /></AreaChart></ResponsiveContainer></Panel>}
          {role === 'admin' && <Panel title="Booking status" icon={CalendarCheck}><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={d.bookingStatus} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3}>{d.bookingStatus.map((_, i) => <Cell key={i} fill={COLORS[i]} stroke="none" />)}</Pie><Tooltip {...tip} /><Legend /></PieChart></ResponsiveContainer></Panel>}
          {role === 'manager' && <Panel title="Restaurant sales · last 7 days" icon={UtensilsCrossed}><ResponsiveContainer width="100%" height={250}><BarChart data={d.foodSales7}><CartesianGrid stroke="rgba(43,33,24,.08)" vertical={false} /><XAxis dataKey="d" {...axis} /><YAxis {...axis} width={48} /><Tooltip {...tip} formatter={(v) => m(v)} /><Bar dataKey="sales" name="Sales" fill="#2f8f5b" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></Panel>}
          {role === 'receptionist' && <><Panel title="Arrivals today" icon={LogIn}>{d.arrivals.length ? d.arrivals.map((b) => <Row key={b._id} b={b} />) : <Empty>No arrivals today.</Empty>}<Link to="/app/bookings" className="btn sm" style={{ marginTop: 12 }}>Open check-in desk</Link></Panel>
            <Panel title="Departures today" icon={LogOut}>{d.departures.length ? d.departures.map((b) => <Row key={b._id} b={b} />) : <Empty>No departures today.</Empty>}<Link to="/app/bookings" className="btn sm" style={{ marginTop: 12 }}>Open check-out desk</Link></Panel></>}
          {role === 'housekeeping' && <><Panel title="Room readiness" icon={BedDouble}><ResponsiveContainer width="100%" height={230}><PieChart><Pie data={[{ name: 'Pending', value: t.pendingTasks }, { name: 'In progress', value: t.activeTasks }, { name: 'Done', value: t.doneTasks }]} dataKey="value" nameKey="name" innerRadius={55} outerRadius={88} paddingAngle={3}>{[0, 1, 2].map((i) => <Cell key={i} fill={['#98681b', '#c99a45', '#2f8f5b'][i]} stroke="none" />)}</Pie><Tooltip {...tip} /><Legend /></PieChart></ResponsiveContainer></Panel>
            <Panel title="Up next" icon={ClipboardList}>{tasks.filter((x) => x.status !== 'completed').slice(0, 6).map((x) => <div key={x._id} className="row sp" style={{ padding: '9px 0', borderBottom: '1px solid var(--line)' }}><div><b>{x.task}</b><div className="muted">{x.room} · {x.time}</div></div><Badge>{x.priority}</Badge></div>)}{!tasks.some((x) => x.status !== 'completed') && <Empty>All tasks done. Great work!</Empty>}<Link to="/app/tasks" className="btn sm" style={{ marginTop: 12 }}>Open tasks</Link></Panel></>}
          {(role === 'admin' || role === 'manager') && <Panel title="Room mix" icon={DoorOpen}><ResponsiveContainer width="100%" height={250}><BarChart data={d.roomMix} layout="vertical"><XAxis type="number" {...axis} /><YAxis type="category" dataKey="name" {...axis} width={100} /><Tooltip {...tip} /><Bar dataKey="value" radius={[0, 8, 8, 0]}>{d.roomMix.map((_, i) => <Cell key={i} fill={COLORS[i + 1]} />)}</Bar></BarChart></ResponsiveContainer></Panel>}
        </div>
      </div>}
    </>
  );
}
const Row = ({ b }) => <div className="row sp" style={{ padding: '9px 0', borderBottom: '1px solid var(--line)' }}><div><b>{b.guestName}</b><div className="muted">{b.roomType} · room {b.roomNumber} · {b.code}</div></div><Badge>{b.status}</Badge></div>;
