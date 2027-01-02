import { useState } from 'react';
import { Link } from 'react-router-dom';
import { USE_MOCK } from '../api/http.js';
import { orderApi } from '../api/services.js';
import { Button, Card, EmptyState, ErrorState, Loading, PageTitle, StatusBadge } from '../components/ui.jsx';
import { cn, fmtDate, money, ORDER_STATUS } from '../lib/format.js';
import { useAsync } from '../lib/useAsync.js';

export default function Orders({embedded=false}) {
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useAsync(() => USE_MOCK?orderApi.list({ status }):Promise.resolve([]), [status]);
  const tabs = [['', 'All'], ...Object.entries(ORDER_STATUS)];
  return (
    <div className={embedded?"min-w-0":"mx-auto max-w-4xl px-4 py-8"}>
      {embedded?<h2 className="mb-4 font-display text-xl font-semibold">My Orders</h2>:<PageTitle>My Orders</PageTitle>}
      <div role="tablist" aria-label="Filter orders by status" className="mb-6 flex gap-1 overflow-x-auto border-b">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={status === k} onClick={() => setStatus(k)} className={cn('-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium', status === k ? 'border-brand font-semibold' : 'border-transparent text-muted hover:text-navy')}>{label}</button>
        ))}
      </div>
      {!USE_MOCK?<EmptyState title="Order history not connected" text="Your orders will be available after the order APIs are connected."/>:loading ? <Loading /> : error ? <ErrorState error={error} onRetry={reload} /> : data.length === 0 ? (
        <EmptyState title="No orders here yet" text={status ? 'No orders with this status.' : 'Your orders will show up here once you place one.'} action={<Button as={Link} to="/products">Start shopping</Button>} />
      ) : (
        <ul className="space-y-3">
          {data.map((o) => (
            <li key={o.id}>
              <Card className="grid gap-3 p-5 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                <div><p className="font-display font-semibold">{o.number}</p><p className="text-sm text-muted">{fmtDate(o.createdAt)} · {o.items.length} {o.items.length === 1 ? 'item' : 'items'}</p></div>
                <div className="flex items-center gap-4"><b>{money(o.summary.total)}</b><StatusBadge status={o.status} /></div>
                <Link to={`/account/orders/${o.id}`} className="text-sm font-semibold underline">View details</Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
