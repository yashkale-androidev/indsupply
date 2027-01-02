import { ApiError } from './errors.js';
import { mockHandler } from './mock.js';

const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
export const USE_MOCK = import.meta.env.MODE === 'live-test' ? false : import.meta.env.MODE === 'test'
  ? import.meta.env.VITE_TEST_LIVE !== 'true'
  : import.meta.env.VITE_USE_MOCK === 'true';
export const LIVE_CATALOG = !USE_MOCK || import.meta.env.VITE_LIVE_CATALOG === 'true';
let TOKEN_KEY = 'indsupply_token';
export const setTokenKey = (key) => { TOKEN_KEY = key; };
const storage = () => USE_MOCK ? localStorage : sessionStorage;
const liveKey = () => TOKEN_KEY + '_session_v1';
let authEpoch = 0;
function writeSession({access,refresh}) {
  if (!access || !refresh) throw new ApiError('The server did not return a valid session.');
  storage().setItem(liveKey(),JSON.stringify({access,refresh}));
}
const readSession = () => {
  try { return JSON.parse(storage().getItem(liveKey()) || 'null'); } catch { return null; }
};
export const tokenStore = {
  get: () => USE_MOCK ? localStorage.getItem(TOKEN_KEY) : readSession()?.access || null,
  refresh: () => readSession()?.refresh || null,
  set: (token) => { if (USE_MOCK) localStorage.setItem(TOKEN_KEY, token); },
  setSession: (data) => { writeSession(data); authEpoch++; },
  clear: () => { authEpoch++; storage().removeItem(liveKey()); localStorage.removeItem(TOKEN_KEY); },
};
function expire() {
  tokenStore.clear();
  window.dispatchEvent(new Event('auth:expired'));
}
const flatten = (v) => Array.isArray(v) ? v.map(flatten).join(' ') : v && typeof v === 'object' ? Object.values(v).map(flatten).join(' ') : String(v ?? '');
function apiError(data, status) {
  const fields = data?.errors || (data && typeof data === 'object' && !Array.isArray(data) ? Object.fromEntries(Object.entries(data).filter(([k]) => !['message','detail','code'].includes(k))) : null);
  const details = fields && Object.fromEntries(Object.entries(fields).map(([k,v]) => [k, flatten(v)]));
  return new ApiError(flatten(data?.detail || data?.message || details?.non_field_errors || (details && Object.values(details)[0])) || `Request failed (${status})`, status, details);
}
async function fetchJson(method, path, { params, body, access } = {}) {
  const clean = Object.entries(params || {}).filter(([,v]) => v !== undefined && v !== null && v !== '');
  const qs = clean.length ? '?' + new URLSearchParams(clean) : '';
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  let response;
  try {
    response = await fetch(BASE + path.replace(/\/+$/, '') + '/' + qs, {
      method, headers: { Accept: 'application/json', ...(body !== undefined && !multipart ? {'Content-Type':'application/json'} : {}), ...(access ? {Authorization:'Bearer ' + access} : {}) },
      body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check that Django is running and try again.');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw apiError(data, response.status);
  if (data === null && response.status !== 204) throw new ApiError('Unexpected response. Check the API proxy configuration.', response.status);
  return data;
}
export const revokeIssuedSession = access => fetchJson('POST','/auth/logout',{access});
let refreshFlight;
async function refreshSession() {
  const original = tokenStore.refresh();
  const epoch = authEpoch;
  if (!original) { expire(); throw new ApiError('Please log in again.', 401); }
  if (refreshFlight?.original === original && refreshFlight.epoch === epoch) return refreshFlight.promise;
  const promise = (async () => {
    try {
      const next = await fetchJson('POST', '/auth/refresh', { body: {refresh: original} });
      if (authEpoch !== epoch || tokenStore.refresh() !== original) throw new ApiError('Session changed. Please retry.', 401);
      writeSession(next);
      return next.access;
    } catch (e) {
      if ([400,401,403].includes(e.status) && authEpoch === epoch && tokenStore.refresh() === original) expire();
      throw e;
    }
  })();
  refreshFlight = {original, epoch, promise};
  try { return await promise; } finally { if (refreshFlight?.promise === promise) refreshFlight = null; }
}
export async function liveRequest(method, path, {params, body, auth = false} = {}) {
  const epoch = authEpoch;
  const access = auth ? tokenStore.get() : null;
  if (auth && !access) throw new ApiError('Please log in again.', 401);
  try { return await fetchJson(method, path, {params,body,access}); }
  catch (e) {
    if (!auth || e.status !== 401 || !tokenStore.get() || authEpoch !== epoch) throw e;
    // Exactly one retry; all concurrent 401s share a refresh rotation.
    const next = tokenStore.get() !== access ? tokenStore.get() : await refreshSession();
    if(authEpoch !== epoch) throw new ApiError('Session changed. Please retry.',401);
    try { return await fetchJson(method, path, {params,body,access:next}); }
    catch (err) { if (err.status === 401 && authEpoch === epoch && tokenStore.get() === next) expire(); throw err; }
  }
}
async function request(method, path, {params,body} = {}) {
  const catalog = LIVE_CATALOG && method === 'GET' && /^\/(products(\/\d+)?|categories|brands|suppliers)\/?$/.test(path);
  if (catalog) return liveRequest(method,path,{params,body});
  if (USE_MOCK) return mockHandler(method,path,{params:params || {},body:body || {},token:tokenStore.get()});
  // Never simulate writes or financial data while using the real backend.
  throw new ApiError('This module is not connected to the backend yet.', 501);
}
export const http = {
  get: (path,params) => request('GET',path,{params}),
  post: (path,body) => request('POST',path,{body}),
  put: (path,body) => request('PUT',path,{body}),
  patch: (path,body) => request('PATCH',path,{body}),
  delete: (path) => request('DELETE',path),
};

// Call activity only on actual user interaction, not on a background timer.
export function trackSessionActivity() {
  if (USE_MOCK) return () => {};
  let last = 0;
  const activity = () => {
    if (!tokenStore.get() || document.hidden || Date.now() - last < 60000) return;
    last = Date.now();
    liveRequest('POST','/auth/session/activity',{auth:true}).catch(() => {});
  };
  window.addEventListener('pointerdown',activity);
  window.addEventListener('keydown',activity);
  return () => { window.removeEventListener('pointerdown',activity); window.removeEventListener('keydown',activity); };
}
