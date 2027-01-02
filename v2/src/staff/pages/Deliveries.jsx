import { USE_MOCK } from '../../api/http.js';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, EmptyState, ErrorState, Loading } from '../../components/ui.jsx';
import { cn, fmtDate, money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { useLoad } from '../state.jsx';
import { fullAddress, isCod, mapsUrl, SIcon } from '../ui.jsx';

const inr = (n) => USE_MOCK ? money(n).replace('.00', ''):'—';

export function CollectChip({ order }) {
  if (order.paymentStatus === 'PAID') return <Badge tone="green">Paid · {isCod(order) ? 'cash received' : 'online'}</Badge>;
  return isCod(order) ? <Badge tone="amber">Collect {inr(order.summary.total)} cash</Badge> : <Badge tone="amber">Online payment pending</Badge>;
}

export default function Deliveries() {
  const [scope, setScope] = useState('active');
  const { data, loading, error, reload } = useLoad(() => USE_MOCK?staffApi.deliveries(scope):Promise.resolve({items:[],summary:{active:"—",deliveredToday:"—"}}), [scope], USE_MOCK?20000:0);
  const s = data?.summary;
  return (
    <>
      {s && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          {[['To deliver', s.active, 'bike'], ['Delivered today', s.deliveredToday, 'check'], ['Cash to collect', inr(s.cashToCollect), 'cash'], ['Cash in hand', inr(s.cashInHand), 'coins']].map(([k, v, icon]) => (
            <Card key={k} className="flex items-center gap-3 p-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-100"><SIcon name={icon} size={20} /></span><span className="min-w-0"><span className="block truncate text-xs text-muted">{k}</span><span className="block truncate font-display text-xl font-bold">{v}</span></span></Card>))}
        </div>
      )}
      {s?.cashInHand > 0 && <p className="mb-4 rounded-xl bg-brand-100 p-3 text-sm text-[#6b4400]">You are holding <b>{inr(s.cashInHand)}</b> in cash. Hand it over to the admin.</p>}
      <div role="tablist" aria-label="Deliveries" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-brand-100 p-1">
        {[['active', 'To deliver'], ['done', 'Completed']].map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={scope === k} onClick={() => setScope(k)} className={cn('min-h-11 rounded-lg text-sm font-semibold', scope === k ? 'bg-white shadow-soft' : 'text-muted')}>{l}</button>)}
      </div>
      {!data ? (loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />) : data.items.length === 0 ? (
        <EmptyState art="box" title={!USE_MOCK?'Deliveries not connected':scope === 'active' ? 'Nothing to deliver right now' : 'No completed deliveries yet'} text={!USE_MOCK?'Your assigned deliveries will appear after the delivery APIs are connected.':scope === 'active' ? 'New orders from the admin show up here by themselves.' : undefined} />
      ) : (
        <ul className="space-y-3">{data.items.map((o) => (
          <li key={o.id}><Card className="p-4">
            <Link to={`/deliveries/${o.id}`} className="block">
              <div className="flex items-start justify-between gap-3"><b className="font-display text-base">{o.number}</b><b className="shrink-0">{inr(o.summary.total)}</b></div>
              <p className="mt-1 text-sm font-medium">{o.address?.name}{o.address?.company ? <span className="font-normal text-muted"> · {o.address.company}</span> : null}</p>
              <p className="line-clamp-2 text-sm text-muted">{fullAddress(o.address)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2"><CollectChip order={o} />{o.deliveredAt && <span className="text-xs text-muted">{fmtDate(o.deliveredAt)}</span>}</div>
            </Link>
            {scope === 'active' && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                <a href={`tel:${o.address?.mobile}`} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-navy/80 text-sm font-semibold hover:bg-brand-50"><SIcon name="phone" size={16} />Call</a>
                <a href={mapsUrl(o.address)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-navy/80 text-sm font-semibold hover:bg-brand-50"><SIcon name="navigate" size={16} />Map</a>
                <Link to={`/deliveries/${o.id}`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand text-sm font-semibold hover:bg-brand-dark">Open</Link>
              </div>)}
          </Card></li>))}</ul>
      )}
    </>
  );
}
