import { USE_MOCK } from '../../api/http.js';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../api/services.js';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Loading, Modal } from '../../components/ui.jsx';
import { cn, fmtDate, money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { useAction } from '../OrderParts.jsx';
import { useLoad } from '../state.jsx';
import { isCod, PageHead, PayChip, StatCard } from '../ui.jsx';

const sum = (list, f) => list.reduce((s, o) => s + f(o), 0);
const inr = (n) => USE_MOCK ? money(n).replace('.00', ''):'—';

export default function Payments() {
  const [tab, setTab] = useState('cash');
  const [method, setMethod] = useState('');
  const [status, setStatus] = useState('');
  const [settle, setSettle] = useState(null);
  const orders = useLoad(() => USE_MOCK?adminApi.orders():Promise.resolve([]), [], USE_MOCK?30000:0);
  const cash = useLoad(() => USE_MOCK?staffApi.cash():Promise.resolve({agents:[],handovers:[]}), [], USE_MOCK?30000:0);
  const { busy, run } = useAction();
  if (!orders.data || !cash.data) return orders.error || cash.error ? <ErrorState error={orders.error || cash.error} onRetry={() => { orders.reload(); cash.reload(); }} /> : <Loading />;

  const live = orders.data.filter((o) => o.status !== 'CANCELLED');
  const online = live.filter((o) => !isCod(o) && o.paymentStatus === 'PAID');
  const cod = live.filter((o) => isCod(o) && o.paymentStatus === 'PAID');
  const codOpen = live.filter((o) => isCod(o) && o.paymentStatus === 'PENDING' && ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status));
  const withAgents = sum(cash.data.agents, (a) => a.total);
  const rows = [...orders.data].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((o) => (!method || (method === 'COD') === isCod(o)) && (!status || o.paymentStatus === status)).slice(0, 100);

  const confirmSettle = async () => {
    if (await run(() => staffApi.settleCash(settle.id), `${money(settle.total)} received from ${settle.name}`)) { setSettle(null); cash.reload(); orders.reload(); }
  };

  return (
    <>
      <PageHead title="Payments" sub="Online payments arrive by themselves. Cash is recorded by the agent, then handed over to you." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Online received" value={inr(sum(online, (o) => o.summary.total))} icon="bank" hint={USE_MOCK?`${online.length} orders · Razorpay`:"API pending"} />
        <StatCard label="Cash collected" value={inr(sum(cod, (o) => o.summary.total))} icon="cash" hint={USE_MOCK?`${cod.length} COD orders`:"API pending"} />
        <StatCard label="Cash still to collect" value={inr(sum(codOpen, (o) => o.summary.total))} icon="clock" hint={USE_MOCK?`${codOpen.length} COD orders unpaid`:"API pending"} highlight={codOpen.length > 0} />
        <StatCard label="Cash with agents" value={inr(withAgents)} icon="coins" hint="Not handed over yet" highlight={withAgents > 0} />
      </div>

      <div role="tablist" aria-label="Payments view" className="mb-4 mt-6 grid max-w-sm grid-cols-2 gap-1 rounded-xl bg-brand-100 p-1">
        {[['cash', 'Cash from agents'], ['all', 'All payments']].map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('min-h-11 rounded-lg text-sm font-semibold', tab === k ? 'bg-white shadow-soft' : 'text-muted')}>{l}</button>)}
      </div>

      {tab === 'cash' ? (
        <div className="space-y-6">
          {cash.data.agents.length === 0 ? <Card><EmptyState title={USE_MOCK?"No cash waiting":"Cash records not connected"} text={USE_MOCK?"When an agent collects cash on delivery it shows up here until they hand it over to you.":"Payment and settlement APIs are pending."} art="box" /></Card> : (
            <div className="grid gap-4 md:grid-cols-2">{cash.data.agents.map((a) => (
              <Card key={a.id} className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3"><div><b className="block font-display text-lg">{a.name}</b><span className="text-sm text-muted">{a.mobile}</span></div><b className="font-display text-2xl">{inr(a.total)}</b></div>
                <ul className="mt-3 divide-y text-sm">{a.orders.map((o) => <li key={o.id} className="flex justify-between gap-3 py-2"><Link className="underline" to={`/orders/${o.id}`}>{o.number}</Link><span className="text-muted">{fmtDate(o.at)}</span><b>{money(o.amount)}</b></li>)}</ul>
                <Button className="mt-4 w-full" onClick={() => setSettle(a)}>Received {inr(a.total)} from {a.name.split(' ')[0]}</Button>
              </Card>))}</div>
          )}
          {cash.data.handovers.length > 0 && (
            <Card className="p-4 sm:p-5"><h2 className="mb-2 font-display text-lg font-semibold">Recent hand-overs</h2>
              <ul className="divide-y text-sm">{cash.data.handovers.map((h) => <li key={h.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2.5"><span><b>{h.agentName}</b> handed over {h.orderCount} order{h.orderCount > 1 ? 's' : ''}</span><span className="text-muted">{fmtDate(h.at)}</span><b>{money(h.amount)}</b></li>)}</ul></Card>
          )}
        </div>
      ) : (
        <>
          <div className="mb-4 grid max-w-md grid-cols-2 gap-3">
            <Field as="select" name="method" aria-label="Payment type" value={method} onChange={(e) => setMethod(e.target.value)}><option value="">Online and COD</option><option value="ONLINE">Online only</option><option value="COD">COD only</option></Field>
            <Field as="select" name="status" aria-label="Payment status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option value="PAID">Paid</option><option value="PENDING">Pending</option><option value="REFUNDED">Refunded</option></Field>
          </div>
          {rows.length === 0 ? <EmptyState title={USE_MOCK?"No payments match":"Payment history not connected"} /> : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b bg-brand-50 text-xs text-muted"><tr>{['Order', 'Customer', 'Date', 'Payment', 'Reference', 'Amount'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody className="divide-y">{rows.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3 font-medium"><Link className="underline" to={`/orders/${o.id}`}>{o.number}</Link></td>
                    <td className="px-4 py-3">{o.customer?.name}</td><td className="px-4 py-3">{fmtDate(o.createdAt)}</td>
                    <td className="px-4 py-3"><PayChip order={o} /></td>
                    <td className="px-4 py-3 text-xs text-muted">{o.cash ? <>Cash · {o.cash.byName}{o.cash.settled ? '' : ' '}{!o.cash.settled && o.cash.byName !== 'Store Admin' && <Badge tone="amber" className="ml-1">With agent</Badge>}</> : o.transactionId || '—'}</td>
                    <td className="px-4 py-3 font-semibold">{money(o.summary.total)}</td>
                  </tr>))}</tbody>
              </table>
            </Card>
          )}
        </>
      )}

      <Modal open={!!settle} onClose={() => setSettle(null)} title="Cash received from agent">
        {settle && (<div className="space-y-4">
          <p className="text-sm">Confirm you have received <b className="font-display text-xl">{money(settle.total)}</b> in cash from <b>{settle.name}</b> for {settle.orders.length} order{settle.orders.length > 1 ? 's' : ''}.</p>
          <div className="flex gap-3"><Button disabled={busy} onClick={confirmSettle}>{busy ? 'Saving…' : 'Yes, I received it'}</Button><Button variant="outline" onClick={() => setSettle(null)}>Not yet</Button></div>
        </div>)}
      </Modal>
    </>
  );
}
