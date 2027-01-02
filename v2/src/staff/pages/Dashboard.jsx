import { Link, useOutletContext } from 'react-router-dom';
import { Button, Card, ErrorState, Loading, ProductImage } from '../../components/ui.jsx';
import { fmtDay, money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { useAction } from '../OrderParts.jsx';
import { USE_MOCK } from '../../api/http.js';
import { LiveCatalogSummary } from './LiveDashboard.jsx';
import { PageHead, StatCard } from '../ui.jsx';

function SalesChart({ series }) {
  const W = 640, H = 220, PX = 44, PY = 26;
  const max = Math.max(...series.map((s) => s.amount), 1);
  const x = (i) => PX + (i * (W - PX - 14)) / Math.max(series.length - 1, 1);
  const y = (v) => H - PY - (v / max) * (H - 2 * PY);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Order value for the last 14 days" className="w-full">
      {[0, 0.5, 1].map((t) => <g key={t}><line x1={PX} x2={W - 14} y1={y(max * t)} y2={y(max * t)} stroke="#efe3c6" /><text x={PX - 8} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="#47596a">{Math.round((max * t) / 1000)}k</text></g>)}
      <polyline points={series.map((s, i) => `${x(i)},${y(s.amount)}`).join(' ')} fill="none" stroke="#f9a401" strokeWidth="3" strokeLinejoin="round" />
      {series.map((s, i) => <circle key={s.date} cx={x(i)} cy={y(s.amount)} r="3.5" fill="#072336"><title>{`${fmtDay(s.date)}: ${money(s.amount)}`}</title></circle>)}
      {series.map((s, i) => i % 3 === 0 && <text key={s.date} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="#47596a">{fmtDay(s.date)}</text>)}
    </svg>
  );
}

export default function Dashboard() {
  const { ov } = useOutletContext();
  const { data, loading, error, reload } = ov;
  const pending = !USE_MOCK;
  const d = data || {needsAction:[],lowStock:[],salesSeries:[]};
  const { busy, run } = useAction();
  if (USE_MOCK && !data) return loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />;
  const confirm = async (o) => { if (await run(() => staffApi.step(o.id, 'CONFIRMED'), `${o.number} confirmed`)) reload(); };
  const inr = (n) => pending ? '—' : money(n).replace('.00', '');

  return (
    <>
      <PageHead title="Dashboard" sub="What needs you right now, and where the money is." />
      {pending && <p className="mb-4 rounded-lg border bg-brand-50 p-3 text-sm">Catalog is connected. Orders, payments, delivery and inventory data are not connected yet.</p>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="New orders" value={pending?'—':d.newOrders} icon="orders" to="/orders?status=PLACED" highlight={d.newOrders > 0} hint="Waiting to be confirmed" />
        <StatCard label="Ready to dispatch" value={pending?'—':d.toDispatch} icon="packed" to="/orders?status=PACKED" hint="Confirmed or packed" />
        <StatCard label="Out for delivery" value={pending?'—':d.outForDelivery} icon="bike" to="/orders?status=OUT_FOR_DELIVERY" />
        <StatCard label="Delivered today" value={pending?'—':d.deliveredToday} icon="truck" to="/orders?status=DELIVERED" />
        <StatCard label="Orders placed today" value={inr(d.salesToday)} icon="rupee" />
        <StatCard label="Online received" value={inr(d.onlineReceived)} icon="bank" hint="Last 30 days, via Razorpay" to="/payments" />
        <StatCard label="Cash to collect" value={inr(d.codToCollect)} icon="cash" hint="COD on the road or unpaid" to="/payments" />
        <StatCard label="Cash with agents" value={inr(d.cashWithAgents)} icon="coins" hint="Not handed over yet" to="/payments" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-4 sm:p-5"><h2 className="mb-3 font-display text-lg font-semibold">Order value, last 14 days</h2>{pending?<div className="grid min-h-44 place-items-center rounded-lg border border-dashed text-sm text-muted">Sales data not connected</div>:<SalesChart series={d.salesSeries}/>}</Card>
        <Card className="p-4 sm:p-5">
          <h2 className="mb-2 font-display text-lg font-semibold">New orders to confirm</h2>
          {d.needsAction.length === 0 ? <p className="py-6 text-center text-sm text-muted">{pending?'Order data not connected.':'You are all caught up.'}</p> : (
            <ul className="divide-y text-sm">{d.needsAction.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-3">
                <Link to={`/orders/${o.id}`} className="min-w-0"><b className="block">{o.number}</b><span className="block truncate text-xs text-muted">{o.customer} · {money(o.total)} · {o.paymentMethod === 'COD' ? 'COD' : o.paymentStatus === 'PAID' ? 'Paid online' : 'Online, unpaid'}</span></Link>
                <Button className="min-h-10 px-4" disabled={busy} onClick={() => confirm(o)}>Confirm</Button>
              </li>))}</ul>
          )}
          <Link to="/orders" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold underline">All orders</Link>
        </Card>
      </div>

      <Card className="mt-6 p-4 sm:p-5">
        <h2 className="mb-3 font-display text-lg font-semibold">Running low</h2>
        {d.lowStock.length === 0 ? <p className="text-sm text-muted">{pending?'Inventory data not connected.':'Everything is well stocked.'}</p> : (
          <ul className="grid gap-x-8 sm:grid-cols-2">{d.lowStock.map((p) => (
            <li key={p.id} className="flex items-center gap-3 border-b py-3 text-sm last:border-0"><ProductImage product={p} className="size-10 shrink-0 rounded-lg border" /><span className="min-w-0 flex-1"><b className="block truncate font-medium">{p.name}</b><span className="text-xs text-muted">{p.sku}</span></span><span className={p.stock === 0 ? 'font-semibold text-red-700' : 'font-semibold'}>{p.stock === 0 ? 'Out of stock' : `${p.stock} left`}</span></li>))}</ul>
        )}
        <Link to="/products" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold underline">Update stock</Link>
      </Card>
      {pending && <LiveCatalogSummary/>}
    </>
  );
}
