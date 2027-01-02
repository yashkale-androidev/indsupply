import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Sheet } from '../components/ui.jsx';
import { cn } from '../lib/format.js';
import { useDocumentTitle } from '../lib/useDocumentTitle.js';
import { staffApi } from './api.js';
import { USE_MOCK } from '../api/http.js';
import { useLoad, useStaff } from './state.jsx';
import { SIcon } from './ui.jsx';

const NAV = [
  ['/', 'Dashboard', 'dashboard', true], ['/orders', 'Orders', 'orders'], ['/products', 'Products', 'boxes'], ['/categories', 'Categories', 'tags'],
  ['/agents', 'Delivery agents', 'bike'], ['/payments', 'Payments', 'wallet'], ['/customers', 'Customers', 'users'],
];
const LIVE_NAV = [...NAV.slice(0,4), ['/brands','Brands','tags'], ...NAV.slice(4)];
const TABS = [NAV[0], NAV[1], NAV[2], NAV[5]];

export default function AdminShell() {
  useDocumentTitle('Admin');
  const { user, signOut, toast } = useStaff();
  const ov = useLoad(() => USE_MOCK ? staffApi.overview() : Promise.resolve(null), [], USE_MOCK ? 30000 : 0);
  const [more, setMore] = useState(false);
  const seen = useRef(null);
  const fresh = ov.data?.newOrders;
  useEffect(() => { // ping when the shop gets a new order while the panel is open
    if (fresh == null) return;
    if (seen.current != null && fresh > seen.current) toast(`${fresh - seen.current} new order${fresh - seen.current > 1 ? 's' : ''} received`, 'success', { label: 'View', to: '/orders?status=PLACED' });
    seen.current = fresh;
  }, [fresh, toast]);

  const side = ({ isActive }) => cn('flex min-h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors', isActive ? 'bg-brand text-navy' : 'text-white hover:bg-white/10');
  const tab = ({ isActive }) => cn('relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', isActive ? 'text-navy' : 'text-muted');
  const badge = (to) => (to === '/orders' && fresh > 0 ? <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs font-bold text-navy">{fresh}</span> : null);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="hidden bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-5">
        <p className="mb-6 font-display text-2xl font-bold">Ind<span className="text-brand">Supply</span><span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold">ADMIN</span></p>
        <nav aria-label="Admin" className="flex flex-1 flex-col gap-1">
          {(USE_MOCK?NAV:LIVE_NAV).map(([to, label, icon, end]) => <NavLink key={to} to={to} end={end} className={side}><SIcon name={icon} size={18} />{label}{badge(to)}</NavLink>)}
        </nav>
        <div className="border-t border-white/15 pt-4 text-sm"><p className="truncate font-medium">{user.name}</p><p className="truncate text-xs text-slate-300">{user.email}</p>
          <button type="button" onClick={signOut} className="mt-3 flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-slate-300 hover:bg-white/10 hover:text-white"><SIcon name="logout" size={18} />Logout</button></div>
      </aside>
      <div className="min-w-0 pb-20 lg:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-2.5 text-white lg:hidden">
          <p className="font-display text-xl font-bold">Ind<span className="text-brand">Supply</span><span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold">ADMIN</span></p>
          <button type="button" aria-label="Logout" onClick={signOut} className="grid size-11 place-items-center rounded-lg hover:bg-white/10"><SIcon name="logout" size={20} /></button>
        </header>
        <main className="mx-auto max-w-6xl p-3 sm:p-6"><Outlet context={{ ov }} /></main>
      </div>
      <nav aria-label="Quick navigation" className="pb-safe fixed inset-x-0 bottom-0 z-40 flex border-t bg-white/95 backdrop-blur lg:hidden">
        {TABS.map(([to, label, icon, end]) => (
          <NavLink key={to} to={to} end={end} className={tab}>
            {({ isActive }) => (<>{isActive && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-brand" />}<span className="relative"><SIcon name={icon} size={22} />{to === '/orders' && fresh > 0 && <span className="absolute -right-2.5 -top-1.5 grid size-4 place-items-center rounded-full bg-brand text-[10px] font-bold text-navy">{fresh}</span>}</span>{label.split(' ')[0]}</>)}
          </NavLink>))}
        <button type="button" onClick={() => setMore(true)} className="flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted"><SIcon name="more" size={22} />More</button>
      </nav>
      <Sheet open={more} onClose={() => setMore(false)} title="More" side="bottom">
        <div className="space-y-1 p-3" onClick={() => setMore(false)}>
          {(USE_MOCK?[NAV[3], NAV[4], NAV[6]]:[NAV[3], ['/brands','Brands','tags'], NAV[4], NAV[6]]).map(([to, label, icon]) => <NavLink key={to} to={to} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-[15px] font-medium hover:bg-brand-50"><SIcon name={icon} size={20} />{label}</NavLink>)}
          <button type="button" onClick={signOut} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-medium text-red-800 hover:bg-red-50"><SIcon name="logout" size={20} />Logout ({user.name.split(' ')[0]})</button>
        </div>
      </Sheet>
    </div>
  );
}
