// Everything the staff portal calls. Products, categories and customers reuse adminApi from ../api/services.js.
// Same REST contract as the storefront (see STAFF_PORTAL.md for the new endpoints your backend must add).
import { ApiError } from '../api/errors.js';
import { http, USE_MOCK, revokeIssuedSession } from '../api/http.js';
import { liveAuth } from '../api/liveApi.js';

export const staffAuth = USE_MOCK ? {
  login: (b) => http.post('/staff/auth/login', b),   // {role: 'ADMIN'|'AGENT', identifier, password} -> {token, user}
  me: () => http.get('/auth/me'),
  logout: () => http.post('/auth/logout'),
} : { login: async b => { const data=await liveAuth.staffLogin({username:b.username || b.identifier,password:b.password}); if(data.user.role!==b.role){ await revokeIssuedSession(data.access).catch(()=>{}); throw new ApiError('This account is assigned to a different role. Select the correct role and try again.',403); } return data; }, me: () => liveAuth.me('staff'), logout:liveAuth.logout };

export const staffApi = {
  // admin only
  overview: () => http.get('/admin/overview'),
  order: (id) => http.get(`/admin/orders/${id}`),
  step: (id, status) => http.post(`/admin/orders/${id}/step`, { status }),            // CONFIRMED | PACKED | CANCELLED
  dispatch: (id, agentId) => http.post(`/admin/orders/${id}/dispatch`, { agentId }),  // PACKED -> OUT_FOR_DELIVERY
  agents: () => http.get('/admin/agents'),
  createAgent: (b) => http.post('/admin/agents', b),
  updateAgent: (id, b) => http.put(`/admin/agents/${id}`, b),
  deleteAgent: (id) => http.delete(`/admin/agents/${id}`),
  cash: () => http.get('/admin/cash'),                                                // cash collected by agents, not yet handed over
  settleCash: (agentId) => http.post('/admin/cash/settle', { agentId }),
  uploadImage: (dataUrl) => http.post('/admin/uploads', { dataUrl }),                 // -> {url}
  // admin + the assigned delivery agent
  deliveries: (scope) => http.get('/delivery/orders', { scope }),                     // scope: active | done -> {items, summary}
  delivery: (id) => http.get(`/delivery/orders/${id}`),
  deliver: (id, cashReceived) => http.post(`/delivery/orders/${id}/deliver`, { cashReceived }),
  receiveCash: (id) => http.post(`/delivery/orders/${id}/cash`),
  failDelivery: (id, reason) => http.post(`/delivery/orders/${id}/fail`, { reason }),
};
