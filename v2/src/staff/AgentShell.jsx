import { Link, Outlet } from 'react-router-dom';
import { useDocumentTitle } from '../lib/useDocumentTitle.js';
import { useStaff } from './state.jsx';
import { SIcon } from './ui.jsx';

export default function AgentShell() {
  useDocumentTitle('My deliveries');
  const { user, signOut } = useStaff();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-2.5">
          <Link to="/deliveries" className="min-w-0"><p className="font-display text-lg font-bold leading-tight">Ind<span className="text-brand">Supply</span> <span className="text-sm font-semibold text-slate-300">Delivery</span></p><p className="truncate text-xs text-slate-300">{user.name}</p></Link>
          <button type="button" onClick={signOut} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-white/10"><SIcon name="logout" size={18} />Logout</button>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-3 py-4 pb-24 sm:px-4"><Outlet /></main>
    </div>
  );
}
