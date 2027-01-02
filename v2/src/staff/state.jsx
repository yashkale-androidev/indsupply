import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { tokenStore, USE_MOCK, trackSessionActivity } from '../api/http.js';
import { staffAuth } from './api.js';

const Ctx = createContext(null);
export const useStaff = () => useContext(Ctx);
const ROLES = ['ADMIN', 'AGENT', 'SUPPLIER'];
export const LAST_ROLE_KEY = 'indsupply_staff_last_role';

/** Own session for the staff portal: only ADMIN and AGENT accounts are accepted, customers are signed out. */
export function StaffProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const toast = useCallback((message, tone = 'info', action) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, message, tone, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) return;
    staffAuth.me().then((u) => (ROLES.includes(u.role) ? setUser(u) : tokenStore.clear())).catch(() => tokenStore.clear()).finally(() => setReady(true));
  }, []);
  useEffect(() => user ? trackSessionActivity() : undefined, [user]);
  useEffect(() => {
    const expired = () => { setUser(null); toast('Your session expired. Please log in again.', 'error'); };
    window.addEventListener('auth:expired', expired);
    return () => window.removeEventListener('auth:expired', expired);
  }, [toast]);

  const signIn = useCallback((data) => {
    const u=data.user;
    if (USE_MOCK) tokenStore.set(data.token); else tokenStore.setSession(data); setUser(u);
    try { localStorage.setItem(LAST_ROLE_KEY, u.role); } catch { /* ignore */ }
  }, []);
  const signOut = useCallback(async () => { try { await staffAuth.logout(); } catch (e) { if (!USE_MOCK && e.status !== 401) { toast('Server logout failed. Please retry.', 'error'); return; } } tokenStore.clear(); setUser(null); }, [toast]);

  const value = useMemo(() => ({ user, ready, signIn, signOut, toast }), [user, ready, signIn, signOut, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[4.75rem] z-[80] flex flex-col items-center gap-2 lg:inset-x-auto lg:bottom-5 lg:right-5 lg:items-end">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`anim-sheet pointer-events-auto flex max-w-md items-center gap-4 rounded-xl px-4 py-3 text-sm font-medium shadow-lift ${t.tone === 'error' ? 'bg-red-800 text-white' : t.tone === 'success' ? 'bg-navy text-white' : 'bg-white text-navy ring-1 ring-edge'}`}>
            <span>{t.message}</span>
            {t.action && <Link to={t.action.to} className="shrink-0 font-bold text-brand underline-offset-2 hover:underline">{t.action.label}</Link>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** Like useAsync, but keeps showing the old data while reloading and can refresh itself in the background (new orders, new dispatches). */
export function useLoad(fn, deps = [], pollMs = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let live = true;
    setState((s) => ({ data: s.data, loading: true, error: null }));
    fnRef.current().then((data) => live && setState({ data, loading: false, error: null }), (error) => live && setState((s) => ({ data: s.data, loading: false, error })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  useEffect(() => {
    if (!pollMs) return undefined;
    let live = true;
    const id = setInterval(() => { if (!document.hidden) fnRef.current().then((data) => live && setState({ data, loading: false, error: null }), () => {}); }, pollMs);
    return () => { live = false; clearInterval(id); };
  }, [pollMs]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload, setData };
}
