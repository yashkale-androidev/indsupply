import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, ErrorState, Loading, StatusBadge } from '../../components/ui.jsx';
import { fmtDate, money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { AddressCard, CashButton, DeliverModal, FailModal, ItemsCard } from '../OrderParts.jsx';
import { useLoad } from '../state.jsx';
import { isCod, SIcon } from '../ui.jsx';

/** The one thing the agent must know: take money, or do not. */
function PayBanner({ order }) {
  const paid = order.paymentStatus === 'PAID';
  if (paid) return <p className="flex items-start gap-2.5 rounded-2xl bg-emerald-50 p-4 text-emerald-900"><SIcon name="check" size={22} className="mt-0.5 shrink-0" /><span><b className="block">{isCod(order) ? `Cash ${money(order.summary.total)} received` : 'Already paid online'}</b><span className="text-sm">{isCod(order) ? `${order.cash?.settled ? 'Handed over to admin.' : 'Hand this cash over to the admin.'}` : 'Do not collect any money.'}</span></span></p>;
  if (isCod(order)) return <p className="rounded-2xl bg-brand p-4 text-navy"><span className="block text-sm font-medium">Collect in cash</span><b className="font-display text-3xl">{money(order.summary.total)}</b></p>;
  return <p className="rounded-2xl bg-brand-100 p-4 text-sm text-[#6b4400]"><b>Online payment not received yet.</b> Do not hand over the order until it shows as paid.</p>;
}

export default function DeliveryDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: o, loading, error, reload, setData } = useLoad(() => staffApi.delivery(id), [id], 20000);
  const [modal, setModal] = useState('');
  if (!o) return loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />;
  const done = (next) => { setModal(''); setData({ ...o, ...next }); reload(); };
  const out = o.status === 'OUT_FOR_DELIVERY';
  const cashDue = o.status === 'DELIVERED' && isCod(o) && o.paymentStatus === 'PENDING';

  return (
    <>
      <Link to="/deliveries" className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted hover:text-navy"><SIcon name="chevronLeft" size={16} />My deliveries</Link>
      <div className="mb-4 flex flex-wrap items-center gap-2"><h1 className="font-display text-2xl font-bold">{o.number}</h1><StatusBadge status={o.status} /></div>
      <div className="space-y-4">
        <PayBanner order={o} />
        <AddressCard order={o} compact />
        <ItemsCard order={o} showPrices={false} />
        {o.deliveredAt && <p className="text-center text-xs text-muted">Delivered {fmtDate(o.deliveredAt)}</p>}
      </div>
      {(out || cashDue) && (
        <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-white p-3">
          <div className="mx-auto flex max-w-xl gap-3">
            {out && <><Button variant="outline" className="flex-1" onClick={() => setModal('fail')}>Couldn’t deliver</Button><Button className="flex-[2]" onClick={() => setModal('deliver')}><SIcon name="check" size={18} />Delivered</Button></>}
            {cashDue && <CashButton order={o} onDone={done} className="w-full" />}
          </div>
        </div>
      )}
      {modal === 'deliver' && <DeliverModal order={o} onClose={() => setModal('')} onDone={done} />}
      {modal === 'fail' && <FailModal order={o} onClose={() => setModal('')} onDone={() => navigate('/deliveries', { replace: true })} />}
    </>
  );
}
