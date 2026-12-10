import { useState } from 'react';
import { useLoad, useStaff } from './state.jsx';
import { staffApi } from './api.js';
import { Badge, Button, Card, Field, Modal } from '../components/ui.jsx';
import { cn, fmtDate, money, ORDER_STATUS, ORDER_STEPS } from '../lib/format.js';
import { fullAddress, isCod, mapsUrl, methodLabel, SIcon } from './ui.jsx';

/** Runs an async action with a spinner-safe `busy` flag and an error toast. */
export function useAction() {
  const { toast } = useStaff();
  const [busy, setBusy] = useState(false);
  const run = async (fn, okMessage) => {
    setBusy(true);
    try { const r = await fn(); if (okMessage) toast(okMessage, 'success'); return r ?? true; }
    catch (e) { toast(e.message, 'error'); return false; }
    finally { setBusy(false); }
  };
  return { busy, run };
}

export function AddressCard({ order, compact }) {
  const a = order.address || {};
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-2 font-display text-lg font-semibold">Deliver to</h2>
      <p className="font-medium">{a.name}{a.company ? <span className="font-normal text-muted"> · {a.company}</span> : null}</p>
      <p className="mt-1 text-sm text-muted">{fullAddress(a)}</p>
      {order.deliveryType === 'WORK_SITE' && <Badge tone="blue" className="mt-2">Work-site delivery</Badge>}
      <div className={cn('mt-3 grid gap-2', compact ? 'grid-cols-2' : 'sm:grid-cols-2')}>
        <a href={`tel:${a.mobile}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-navy/80 text-sm font-semibold hover:bg-brand-50"><SIcon name="phone" size={17} />Call {a.mobile}</a>
        <a href={mapsUrl(a)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-navy/80 text-sm font-semibold hover:bg-brand-50"><SIcon name="navigate" size={17} />Navigate</a>
      </div>
    </Card>
  );
}

export function ItemsCard({ order, showPrices = true }) {
  const s = order.summary || {};
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-2 font-display text-lg font-semibold">Items ({order.items.length})</h2>
      <ul className="divide-y text-sm">
        {order.items.map((i) => (
          <li key={i.productId} className="flex items-start justify-between gap-3 py-2.5">
            <span className="min-w-0"><b className="block font-medium">{i.name}</b><span className="text-xs text-muted">{i.sku} · {i.qty} {i.unit}{i.qty === 1 ? '' : 's'}{showPrices ? ` × ${money(i.price)}` : ''}</span></span>
            {showPrices ? <b className="shrink-0">{money(i.price * i.qty)}</b> : <b className="shrink-0">× {i.qty}</b>}
          </li>
        ))}
      </ul>
      {showPrices && (
        <dl className="mt-2 space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(s.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">GST</dt><dd>{money(s.gst)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{s.delivery ? money(s.delivery) : 'Free'}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{money(s.total)}</dd></div>
        </dl>
      )}
      {showPrices && order.billingType === 'GST' && <p className="mt-3 rounded-lg bg-brand-50 p-3 text-xs text-muted">GST invoice for <b className="text-navy">{order.gstLegalName}</b> · GSTIN {order.gstin}</p>}
    </Card>
  );
}

/** Where the money is: online orders show up as paid automatically; cash is recorded by the agent or admin. */
export function PaymentCard({ order }) {
  const cod = isCod(order), paid = order.paymentStatus === 'PAID', c = order.cash;
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-2 font-display text-lg font-semibold">Payment</h2>
      <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted">{methodLabel(order)}</span><b className="text-lg">{money(order.summary.total)}</b></div>
      <div className={cn('mt-3 flex items-start gap-2.5 rounded-xl p-3 text-sm', paid ? 'bg-emerald-50 text-emerald-900' : order.paymentStatus === 'REFUNDED' ? 'bg-slate-100 text-slate-700' : 'bg-brand-100 text-[#6b4400]')}>
        <SIcon name={paid ? 'check' : 'clock'} size={18} className="mt-0.5 shrink-0" />
        <div>
          {order.paymentStatus === 'REFUNDED' && <b>Refund due / refunded to the customer.</b>}
          {order.paymentStatus === 'FAILED' && <b>Online payment failed.</b>}
          {paid && !cod && <><b>Received online.</b><span className="block text-xs">Confirmed automatically by Razorpay. Ref: {order.transactionId}</span></>}
          {paid && cod && c && <><b>Cash received by {c.byName}.</b><span className="block text-xs">{fmtDate(c.at)} · {c.settled ? `Handed over to admin${c.settledAt ? ` on ${fmtDate(c.settledAt)}` : ''}` : 'Still with the delivery agent'}</span></>}
          {order.paymentStatus === 'PENDING' && cod && <><b>Cash to be collected on delivery.</b><span className="block text-xs">Record it when the customer pays.</span></>}
          {order.paymentStatus === 'PENDING' && !cod && <><b>Waiting for the online payment.</b><span className="block text-xs">The customer can pay from My Orders. It turns Paid automatically.</span></>}
        </div>
      </div>
    </Card>
  );
}

export function Timeline({ order }) {
  const done = Object.fromEntries(order.timeline.map((t) => [t.status, t]));
  const steps = order.status === 'CANCELLED' ? [...order.timeline.map((t) => t.status)] : ORDER_STEPS;
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 font-display text-lg font-semibold">Progress</h2>
      <ol className="space-y-3">
        {steps.map((s) => (
          <li key={s} className="flex items-start gap-3">
            <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2', done[s] ? (s === 'CANCELLED' ? 'border-red-700 bg-red-700 text-white' : 'border-brand bg-brand') : 'bg-white text-muted')}>{done[s] && <SIcon name="check" size={13} />}</span>
            <span className="text-sm"><b className="block font-medium">{ORDER_STATUS[s]}</b><span className="text-xs text-muted">{done[s] ? `${fmtDate(done[s].at)}${done[s].by ? ` · ${done[s].by}` : ''}` : 'Pending'}</span></span>
          </li>
        ))}
      </ol>
      {order.deliveryAttempts?.length > 0 && (
        <div className="mt-4 border-t pt-3 text-xs text-muted"><b className="block text-navy">Delivery attempts that did not complete</b>
          {order.deliveryAttempts.map((a, i) => <p key={i} className="mt-1">{fmtDate(a.at)} · {a.by}: {a.reason}</p>)}
        </div>
      )}
    </Card>
  );
}

/** Admin picks the delivery agent; the order moves to Out for delivery and appears on that agent's phone. */
export function DispatchModal({ order, onClose, onDone }) {
  const agents = useLoad(() => staffApi.agents(), []);
  const [agentId, setAgentId] = useState('');
  const { busy, run } = useAction();
  const active = (agents.data || []).filter((a) => a.active !== false);
  const go = async () => { const r = await run(() => staffApi.dispatch(order.id, agentId), `${order.number} sent out for delivery`); if (r) onDone(r); };
  return (
    <Modal open onClose={onClose} title={`Dispatch ${order.number}`}>
      {agents.loading && !agents.data ? <p className="py-6 text-center text-sm text-muted">Loading agents…</p> : active.length === 0 ? (
        <p className="rounded-lg bg-brand-50 p-4 text-sm">No active delivery agent yet. Add one under <b>Delivery agents</b>, then dispatch the order.</p>
      ) : (
        <div className="space-y-4">
          <fieldset><legend className="mb-2 text-sm font-medium">Who will deliver it?</legend>
            <div className="space-y-2">{active.map((a) => (
              <label key={a.id} className={cn('flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3', agentId === a.id && 'border-brand bg-brand-50')}>
                <input type="radio" name="agent" className="size-4 accent-navy" checked={agentId === a.id} onChange={() => setAgentId(a.id)} />
                <span className="flex-1 text-sm"><b className="block">{a.name}</b><span className="text-xs text-muted">{a.mobile}{a.vehicle ? ` · ${a.vehicle}` : ''}</span></span>
                <span className="text-xs text-muted">{a.activeDeliveries} on the road</span>
              </label>))}</div>
          </fieldset>
          <div className="flex gap-3"><Button disabled={!agentId || busy} onClick={go}>{busy ? 'Sending…' : 'Send out for delivery'}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
        </div>
      )}
    </Modal>
  );
}

/** The key moment: COD asks "did you take the cash?"; online orders are already paid so there is nothing to collect. */
export function DeliverModal({ order, onClose, onDone }) {
  const { busy, run } = useAction();
  const cod = isCod(order), pending = order.paymentStatus === 'PENDING';
  const go = async (cashReceived) => { const r = await run(() => staffApi.deliver(order.id, cashReceived), `${order.number} delivered`); if (r) onDone(r); };
  const blocked = !cod && order.paymentStatus !== 'PAID';
  return (
    <Modal open onClose={onClose} title={`Deliver ${order.number}`}>
      {blocked ? (
        <div className="space-y-4"><p className="rounded-lg bg-brand-100 p-4 text-sm text-[#6b4400]">The customer chose online payment, and it has not been received yet. Ask them to pay from <b>My Orders</b> first (it turns Paid automatically).</p><Button variant="outline" onClick={onClose}>Close</Button></div>
      ) : cod && pending ? (
        <div className="space-y-4">
          <p className="text-sm">Collect <b className="font-display text-2xl">{money(order.summary.total)}</b> in cash from {order.address?.name}.</p>
          <Button className="w-full" disabled={busy} onClick={() => go(true)}><SIcon name="cash" size={18} />Cash received · Mark delivered</Button>
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => go(false)}>Delivered, payment still pending</Button>
          <p className="text-xs text-muted">If you choose the second option, you can record the cash later from the order.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900"><SIcon name="check" size={18} className="mt-0.5 shrink-0" /><span><b>Payment already received online.</b> Do not collect any money from the customer.</span></p>
          <Button className="w-full" disabled={busy} onClick={() => go(false)}>Mark delivered</Button>
        </div>
      )}
    </Modal>
  );
}

export function FailModal({ order, onClose, onDone }) {
  const { busy, run } = useAction();
  const [reason, setReason] = useState('Customer not available');
  const [other, setOther] = useState('');
  const text = reason === 'Other' ? other : reason;
  const go = async () => { const r = await run(() => staffApi.failDelivery(order.id, text), 'Order returned to the shop'); if (r) onDone(r); };
  return (
    <Modal open onClose={onClose} title="Could not deliver?">
      <div className="space-y-4">
        <Field as="select" name="reason" label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>{['Customer not available', 'Wrong or incomplete address', 'Customer refused the order', 'Site closed', 'Other'].map((r) => <option key={r}>{r}</option>)}</Field>
        {reason === 'Other' && <Field name="other" label="Tell us what happened" value={other} onChange={(e) => setOther(e.target.value)} />}
        <p className="text-xs text-muted">The order goes back to <b>Packed</b> so the admin can send it out again.</p>
        <div className="flex gap-3"><Button variant="danger" disabled={busy || !text.trim()} onClick={go}>Return order</Button><Button variant="outline" onClick={onClose}>Back</Button></div>
      </div>
    </Modal>
  );
}

export function CashButton({ order, onDone, className }) {
  const { busy, run } = useAction();
  const go = async () => { const r = await run(() => staffApi.receiveCash(order.id), `Cash recorded for ${order.number}`); if (r) onDone(r); };
  return <Button className={className} disabled={busy} onClick={go}><SIcon name="cash" size={18} />{busy ? 'Saving…' : `Cash received ${money(order.summary.total)}`}</Button>;
}
