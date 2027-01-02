// The full REST contract the frontend expects from your backend. See README.md for payload shapes.
import { http, USE_MOCK, LIVE_CATALOG } from './http.js';
import { liveAuth, arrayOf } from './liveApi.js';

import {
  mapProduct,
  mapProductList,
  mapCategories,
} from './catalogAdapter.js';



export const authApi = USE_MOCK ? {
  register: (b) => http.post('/auth/register', b),            // {name, company, mobile, email, password} -> {token, user}
  login: (b) => http.post('/auth/login', b),                  // {identifier, password} -> {token, user}
  requestOtp: (b) => http.post('/auth/otp/request', b),       // {identifier} -> {sent: true}
  verifyOtp: (b) => http.post('/auth/otp/verify', b),         // {identifier, otp} -> {token, user}
  forgotPassword: (b) => http.post('/auth/forgot-password', b),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),                             // -> user
} : liveAuth;


export const categoryApi = {
  list: async () => {
    if (!LIVE_CATALOG) {
      return http.get('/categories');
    }

    const [categories, products] = await Promise.all([
      http.get('/categories'),
      http.get('/products'),
    ]);

    return mapCategories(arrayOf(categories,'categories'), arrayOf(products,'products'));
  },
};

export const productApi = {
  // Product listing
  list: async (params = {}) => {
    if (!LIVE_CATALOG) {
      return http.get('/products', params);
    }

    const [products, categories, brands] =
      await Promise.all([
        http.get('/products'),
        http.get('/categories'),
        http.get('/brands'),
      ]);

    return mapProductList(
      arrayOf(products,'products'),
      arrayOf(categories,'categories'),
      arrayOf(brands,'brands'),
      params
    );
  },

  // Individual product details
  get: async (id) => {
    if (!LIVE_CATALOG) {
      return http.get(`/products/${id}`);
    }

    const [product, categories, brands] =
      await Promise.all([
        http.get(`/products/${id}`),
        http.get('/categories'),
        http.get('/brands'),
      ]);

    return mapProduct(
      product,
      arrayOf(categories,'categories'),
      arrayOf(brands,'brands')
    );
  },
};


export const cartApi = {
  get: () => http.get('/cart'),                               // -> {items, summary, count}
  add: (productId, qty) => http.post('/cart/items', { productId, qty }),
  update: (productId, qty) => http.patch(`/cart/items/${productId}`, { qty }),
  remove: (productId) => http.delete(`/cart/items/${productId}`),
};

export const orderApi = {
  create: (b) => http.post('/orders', b),                     // {address, paymentMethod} -> order
  list: (params) => http.get('/orders', params),              // status
  get: (id) => http.get(`/orders/${id}`),
  cancel: (id) => http.post(`/orders/${id}/cancel`),
};

export const paymentApi = {
  create: (orderId) => http.post('/payments/create', { orderId }),   // -> {gatewayOrderId, amount, ...}
  verify: (b) => http.post('/payments/verify', b),                    // {orderId, gatewayPaymentId, signature?}
};

export const customerApi = {
  getProfile: () => http.get('/customers/me'),
  updateProfile: (b) => http.put('/customers/me', b),
};

export const supportApi = { send: (b) => http.post('/support', b) };

export const adminApi = {
  dashboard: () => http.get('/admin/dashboard'),
  products: (params) => http.get('/admin/products', params),
  createProduct: (b) => http.post('/admin/products', b),
  updateProduct: (id, b) => http.put(`/admin/products/${id}`, b),
  deleteProduct: (id) => http.delete(`/admin/products/${id}`),
  createCategory: (b) => http.post('/admin/categories', b),
  updateCategory: (slug, b) => http.put(`/admin/categories/${slug}`, b),
  deleteCategory: (slug) => http.delete(`/admin/categories/${slug}`),
  orders: (params) => http.get('/admin/orders', params),
  updateOrderStatus: (id, status) => http.patch(`/admin/orders/${id}/status`, { status }),
  customers: (params) => http.get('/admin/customers', params),
};
