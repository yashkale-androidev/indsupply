import { USE_MOCK } from '../../api/http.js';
import { useState } from 'react';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Loading, Modal } from '../../components/ui.jsx';
import { money } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { useLoad, useStaff } from '../state.jsx';
import { PageHead, SIcon } from '../ui.jsx';

function AgentForm({ initial, onSaved, onClose }) {
  const { toast } = useStaff();
  const editing = !!initial?.id;
  const [f, setF] = useState({ name: '', mobile: '', email: '', vehicle: '', active: true, ...initial, password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const bind = (name, label, extra) => <Field name={name} label={label} value={f[name] ?? ''} error={errors[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} {...extra} />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({});
    try { editing ? await staffApi.updateAgent(initial.id, f) : await staffApi.createAgent(f); toast(editing ? 'Agent updated' : 'Agent added. They can log in now.', 'success'); onSaved(); }
    catch (err) { setErrors(err.details || {}); toast(err.message, 'error'); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {bind('name', 'Full name')}
      {bind('mobile', 'Mobile number (their login)', { inputMode: 'numeric', maxLength: 10 })}
      {bind('email', 'Email (optional)', { type: 'email' })}
      {bind('vehicle', 'Vehicle number (optional)')}
      {bind('password', editing ? 'New password (leave empty to keep the current one)' : 'Password', { type: 'text', autoComplete: 'off', hint: 'At least 6 characters. Share it with the agent personally.' })}
      {editing && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-navy" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Account active (can log in and receive orders)</label>}
      <div className="flex gap-3"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add agent'}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}

export default function Agents() {
  const { toast } = useStaff();
  const [editing, setEditing] = useState(null);
  const { data, loading, error, reload } = useLoad(() => USE_MOCK ? staffApi.agents() : Promise.resolve([]), []);
  const remove = async (a) => {
    if (!window.confirm(`Delete ${a.name}?`)) return;
    try { await staffApi.deleteAgent(a.id); toast('Agent deleted', 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return (
    <>
      <PageHead title="Delivery agents" sub="Agents log in from the staff login page by choosing “Delivery agent”." right={<Button disabled={!USE_MOCK} onClick={() => setEditing({})}><SIcon name="plus" size={18} />Add agent</Button>} />
      {!data ? (loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />) : data.length === 0 ? <EmptyState title={USE_MOCK?"No delivery agents yet":"Delivery agents not connected"} text={USE_MOCK?"Add your first agent so you can dispatch orders.":"Account onboarding and delivery management APIs are pending."} /> : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((a) => (
            <Card key={a.id} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><b className="block font-display text-lg">{a.name}</b><span className="text-sm text-muted">{a.mobile}{a.vehicle ? ` · ${a.vehicle}` : ''}</span></div>
                <Badge tone={a.active === false ? 'gray' : 'green'}>{a.active === false ? 'Inactive' : 'Active'}</Badge>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
                {[['On the road', a.activeDeliveries], ['Delivered', a.delivered], ['Cash held', money(a.cashInHand).replace('.00', '')]].map(([k, v]) => <div key={k} className="rounded-xl bg-brand-50 p-2.5"><dd className="font-display text-lg font-bold">{v}</dd><dt className="text-xs text-muted">{k}</dt></div>)}
              </dl>
              <div className="mt-4 flex gap-2"><Button variant="outline" className="min-h-10" onClick={() => setEditing(a)}><SIcon name="edit" size={16} />Edit</Button><Button variant="danger" className="min-h-10" onClick={() => remove(a)}><SIcon name="trash" size={16} />Delete</Button></div>
            </Card>))}
        </div>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit delivery agent' : 'Add delivery agent'}>
        {editing && <AgentForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
    </>
  );
}
