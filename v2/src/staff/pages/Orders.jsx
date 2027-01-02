import { USE_MOCK } from '../../api/http.js';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminApi } from '../../api/services.js';
import { Button, EmptyState, ErrorState, Field, Loading, StatusBadge } from '../../components/ui.jsx';
import { cn, fmtDate, money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { CashButton, DispatchModal, useAction } from '../OrderParts.jsx';
import { useLoad } from '../state.jsx';
import { isCod, PageHead, PayChip, SIcon } from '../ui.jsx';

const TABS = [['', 'All'], ['PLACED', 'New'], ['CONFIRMED', 'Confirmed'], ['PACKED', 'Packed'], ['OUT_FOR_DELIVERY', 'Out for delivery'], ['DELIVERED', 'Delivered'], ['CANCELLED', 'Cancelled']];

/** The one button an order needs next, so most orders are handled without opening them. */
export function NextAction({ order: o, reload, onDispatch }) {
  const { busy, run } = useAction();
  const step = (status, msg) => async () => { if (await run(() => staffApi.step(o.id, status), msg)) reload(); };
  if (o.status === 'PLACED') return <Button className="min-h-10 px-4" disabled={busy} onClick={step('CONFIRMED', `${o.number} confirmed`)}>Confirm order</Button>;
  if (o.status === 'CONFIRMED') return <Button className="min-h-10 px-4" disabled={busy} onClick={step('PACKED', `${o.number} marked packed`)}>Mark packed</Button>;
  if (o.status === 'PACKED') return <Button className="min-h-10 px-4" onClick={() => onDispatch(o)}><SIcon name="bike" size={17} />Dispatch</Button>;
  if (o.status === 'DELIVERED' && isCod(o) && o.paymentStatus === 'PENDING') return <CashButton order={o} onDone={reload} className="min-h-10 px-4" />;
  return null;
}

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const [q, setQ] = useState('');
  const [pay, setPay] = useState('');
  const [dispatching, setDispatching] = useState(null);
  const { data, loading, error, reload } = useLoad(() => USE_MOCK ? adminApi.orders() : Promise.resolve([]), [], USE_MOCK?30000:0);

  const orders = useMemo(() => [...(data || [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data]);
  const count = (s) => orders.filter((o) => !s || o.status === s).length;
  const term = q.trim().toLowerCase();
  const list = orders.filter((o) => (!status || o.status === status) && (!pay || o.paymentStatus === pay)
    && (!term || [o.number, o.customer?.name, o.customer?.company, o.customer?.mobile, o.address?.name].some((f) => f?.toLowerCase().includes(term))));

  if (!data) return loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />;
  return (
    <>
      <PageHead title="Orders" sub="Confirm, pack and send out orders. Online payments turn Paid by themselves." />
      <div className="no-scrollbar -mx-3 mb-4 flex gap-2 overflow-x-auto px-3 sm:mx-0 sm:px-0" role="tablist" aria-label="Order status">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" type="button" aria-selected={status === k} onClick={() => setParams(k ? { status: k } : {})}
            className={cn('flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold', status === k ? 'border-navy bg-navy text-white' : 'bg-white hover:bg-brand-50')}>
            {label}<span className={cn('rounded-full px-1.5 text-xs', status === k ? 'bg-white/20' : 'bg-brand-100')}>{USE_MOCK?count(k):'—'}</span>
          </button>))}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Field name="q" aria-label="Search orders" placeholder="Search order number, customer or mobile" value={q} onChange={(e) => setQ(e.target.value)} />
        <Field as="select" name="pay" aria-label="Payment" value={pay} onChange={(e) => setPay(e.target.value)}><option value="">All payments</option><option value="PENDING">Payment pending</option><option value="PAID">Paid</option></Field>
      </div>

      {list.length === 0 ? <EmptyState title={USE_MOCK?"No orders here":"Orders not connected"} text={USE_MOCK?"Try another status or clear the search.":"Order management APIs are pending."} /> : (
        <ul className="space-y-3">
          {list.map((o) => (
            <li key={o.id} className={cn('rounded-2xl border bg-white p-4', o.status === 'PLACED' && 'border-brand')}>
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <Link to={`/orders/${o.id}`} className="min-w-0 flex-1 basis-56">
                  <b className="font-display text-base">{o.number}</b><span className="ml-2 text-xs text-muted">{fmtDate(o.createdAt)}</span>
                  <span className="mt-0.5 block text-sm">{o.customer?.name}{o.customer?.company ? <span className="text-muted"> · {o.customer.company}</span> : null}</span>
                  <span className="block text-xs text-muted">{o.items.length} item{o.items.length > 1 ? 's' : ''} · <b className="text-navy">{money(o.summary.total)}</b>{o.agentName ? ` · Agent: ${o.agentName}` : ''}</span>
                </Link>
                <div className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><PayChip order={o} /></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 empty:hidden">
                <NextAction order={o} reload={reload} onDispatch={setDispatching} />
                <Link to={`/orders/${o.id}`} className="ml-auto inline-flex min-h-10 items-center gap-1 text-sm font-semibold underline">Details<SIcon name="chevronRight" size={15} /></Link>
              </div>
            </li>))}
        </ul>
      )}
      {dispatching && <DispatchModal order={dispatching} onClose={() => setDispatching(null)} onDone={() => { setDispatching(null); reload(); }} />}
    </>
  );
}
