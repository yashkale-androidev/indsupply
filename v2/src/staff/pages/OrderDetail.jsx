import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, ErrorState, Loading, StatusBadge } from '../../components/ui.jsx';
import { fmtDate } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { AddressCard, CashButton, DeliverModal, DispatchModal, ItemsCard, PaymentCard, Timeline, useAction } from '../OrderParts.jsx';
import { useLoad } from '../state.jsx';
import { isCod, PayChip, SIcon } from '../ui.jsx';

export default function OrderDetail() {
  const { id } = useParams();
  const { data: o, loading, error, reload, setData } = useLoad(() => staffApi.order(id), [id], 20000);
  const { busy, run } = useAction();
  const [modal, setModal] = useState('');
  if (!o) return loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />;

  const done = (next) => { setModal(''); setData({ ...o, ...next }); reload(); };
  const step = (status, msg) => async () => { const r = await run(() => staffApi.step(o.id, status), msg); if (r) done(r); };
  const cancel = () => { if (window.confirm(`Cancel ${o.number}? Stock will be added back.${o.paymentStatus === 'PAID' ? ' The customer has already paid online, so a refund is due.' : ''}`)) step('CANCELLED', `${o.number} cancelled`)(); };
  const cancellable = ['PLACED', 'CONFIRMED', 'PACKED'].includes(o.status);

  return (
    <>
      <Link to="/orders" className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted hover:text-navy"><SIcon name="chevronLeft" size={16} />All orders</Link>
      <div className="mb-5 flex flex-wrap items-center gap-3"><h1 className="font-display text-2xl font-bold sm:text-3xl">{o.number}</h1><StatusBadge status={o.status} /><PayChip order={o} /><span className="text-sm text-muted">{fmtDate(o.createdAt)}</span></div>

      {o.status !== 'CANCELLED' && (
        <Card className="mb-5 border-brand bg-brand-50 p-4 sm:p-5">
          <h2 className="mb-1 font-display text-lg font-semibold">
            {{ PLACED: 'New order: confirm it', CONFIRMED: 'Pack the items', PACKED: 'Ready to go out', OUT_FOR_DELIVERY: `With ${o.agentName || 'the delivery agent'}`, DELIVERED: isCod(o) && o.paymentStatus === 'PENDING' ? 'Delivered. Cash not recorded yet' : 'Delivered' }[o.status]}
          </h2>
          <p className="mb-3 text-sm text-muted">
            {o.status === 'PLACED' && 'Check stock and confirm. The customer is told as soon as you do.'}
            {o.status === 'CONFIRMED' && 'Pick and pack the items, then mark it packed.'}
            {o.status === 'PACKED' && 'Choose a delivery agent. The order then shows up on their phone.'}
            {o.status === 'OUT_FOR_DELIVERY' && `Sent out ${o.dispatchedAt ? fmtDate(o.dispatchedAt) : ''}. The agent marks it delivered and records any cash. You can also do it here.`}
            {o.status === 'DELIVERED' && (o.paymentStatus === 'PAID' ? 'Everything is complete.' : 'Record the cash once the customer has paid.')}
          </p>
          <div className="flex flex-wrap gap-3">
            {o.status === 'PLACED' && <Button disabled={busy} onClick={step('CONFIRMED', `${o.number} confirmed`)}>Confirm order</Button>}
            {o.status === 'CONFIRMED' && <Button disabled={busy} onClick={step('PACKED', `${o.number} marked packed`)}>Mark packed</Button>}
            {o.status === 'PACKED' && <Button onClick={() => setModal('dispatch')}><SIcon name="bike" size={18} />Dispatch</Button>}
            {o.status === 'OUT_FOR_DELIVERY' && <Button onClick={() => setModal('deliver')}><SIcon name="check" size={18} />Mark delivered</Button>}
            {o.status === 'DELIVERED' && isCod(o) && o.paymentStatus === 'PENDING' && <CashButton order={o} onDone={done} />}
            {cancellable && <Button variant="danger" disabled={busy} onClick={cancel}>Cancel order</Button>}
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5"><ItemsCard order={o} /><AddressCard order={o} /></div>
        <div className="space-y-5">
          <PaymentCard order={o} />
          <Card className="p-4 sm:p-5"><h2 className="mb-2 font-display text-lg font-semibold">Customer</h2>
            <p className="font-medium">{o.customer?.name}</p><p className="text-sm text-muted">{o.customer?.company || '—'}</p><p className="text-sm text-muted">{o.customer?.mobile}{o.customer?.email ? ` · ${o.customer.email}` : ''}</p>
            {o.agentName && <p className="mt-3 border-t pt-3 text-sm"><span className="text-muted">Delivery agent: </span><b>{o.agentName}</b></p>}
          </Card>
          <Timeline order={o} />
        </div>
      </div>
      {modal === 'dispatch' && <DispatchModal order={o} onClose={() => setModal('')} onDone={done} />}
      {modal === 'deliver' && <DeliverModal order={o} onClose={() => setModal('')} onDone={done} />}
    </>
  );
}
