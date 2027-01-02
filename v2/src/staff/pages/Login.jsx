import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { USE_MOCK } from '../../api/http.js';
import { Button, Field } from '../../components/ui.jsx';
import { useDocumentTitle } from '../../lib/useDocumentTitle.js';
import { cn } from '../../lib/format.js';
import { staffAuth } from '../api.js';
import { LAST_ROLE_KEY, useStaff } from '../state.jsx';
import { SIcon } from '../ui.jsx';

const BASE_ROLES = [
  { id: 'ADMIN', label: 'Admin', icon: 'store', text: 'Manage products, orders and payments', idLabel: 'Email or mobile', ph: 'admin@indsupply.in', demo: 'admin@indsupply.in / admin123' },
  { id: 'AGENT', label: 'Delivery agent', icon: 'bike', text: 'See your deliveries and collect cash', idLabel: 'Mobile number', ph: '10-digit mobile', demo: '9011111111 / agent123' },
];
const ROLES = USE_MOCK?BASE_ROLES:[BASE_ROLES[0], {id:'SUPPLIER',label:'Supplier',icon:'boxes',text:'Manage your products, stock and quotations'}, BASE_ROLES[1]];
const lastRole = () => { try { const saved=localStorage.getItem(LAST_ROLE_KEY); return ROLES.some(r=>r.id===saved)?saved:'ADMIN'; } catch { return 'ADMIN'; } };

export default function Login() {
  useDocumentTitle('Staff login');
  const { user, signIn } = useStaff();
  const [role, setRole] = useState(lastRole);
  const [f, setF] = useState({ identifier: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const R = ROLES.find((r) => r.id === role);

  if (user) return <Navigate to={user.role === 'AGENT' ? '/deliveries' : user.role === 'SUPPLIER' ? '/supplier' : '/'} replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { signIn(await staffAuth.login({ role, identifier: f.identifier.trim(), password: f.password })); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="bg-navy px-6 py-8 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <p className="font-display text-2xl font-bold lg:text-3xl">Ind<span className="text-brand">Supply</span><span className="ml-2 rounded bg-white/15 px-2 py-0.5 align-middle text-xs font-semibold">Staff</span></p>
        <div className="mt-8 hidden max-w-sm lg:block">
          <p className="font-display text-3xl font-semibold leading-tight">{USE_MOCK?'Every order, from the shelf to the site gate.':'Manage your IndSupply workspace.'}</p>
          <p className="mt-4 text-slate-300">{USE_MOCK?'Confirm and pack orders, send them out with the right delivery agent, and see exactly which payments are in.':'Sign in with the staff account assigned to your role.'}</p>
        </div>
        <p className="hidden text-sm text-slate-400 lg:block">For IndSupply team members only.</p>
      </div>
      <main className="flex items-start justify-center px-4 py-8 sm:px-6 lg:items-center lg:py-12">
        <form onSubmit={submit} noValidate className="w-full max-w-md space-y-5">
          <div><h1 className="font-display text-2xl font-bold">Staff login</h1><p className="mt-1 text-sm text-muted">{USE_MOCK?'Choose how you are signing in.':'Choose your role and use your assigned staff username and password.'}</p></div>
          <div role="radiogroup" aria-label="Sign in as" className={cn('grid gap-3',USE_MOCK?'grid-cols-2':'grid-cols-1 sm:grid-cols-3')}>
            {ROLES.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={role === r.id} onClick={() => { setRole(r.id); setError(''); }}
                className={cn('rounded-xl border p-3.5 text-left transition', role === r.id ? 'border-brand bg-brand-50 ring-2 ring-brand/40' : 'bg-white hover:bg-brand-50')}>
                <SIcon name={r.icon} size={22} /><b className="mt-2 block text-sm">{r.label}</b><span className="mt-0.5 block text-xs leading-snug text-muted">{r.text}</span>
              </button>))}
          </div>
          <Field name="identifier" label={USE_MOCK?R.idLabel:'Staff username'} placeholder={USE_MOCK?R.ph:'Enter your username'} autoComplete="username" inputMode={USE_MOCK?(role === 'AGENT' ? 'numeric' : 'email'):'text'} value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} />
          <div className="relative">
            <Field name="password" label="Password" type={show ? 'text' : 'password'} autoComplete="current-password" className="[&_input]:pr-12" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
            <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} className="absolute right-1 top-[1.85rem] grid size-10 place-items-center rounded-lg text-muted hover:text-navy"><SIcon name={show ? 'eyeOff' : 'eye'} size={18} /></button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy || !f.identifier || !f.password}>{busy ? 'Signing in…' : USE_MOCK ? `Login as ${R.label}` : 'Login'}</Button>
          {USE_MOCK && role === 'AGENT' && <p className="text-xs text-muted">Delivery agent accounts are created by the admin. Forgot your password? Ask the admin to set a new one.</p>}
          {USE_MOCK && <p className="rounded-lg bg-brand-50 p-3 text-xs text-muted">Demo {R.label.toLowerCase()}: {R.demo}</p>}
        </form>
      </main>
    </div>
  );
}
