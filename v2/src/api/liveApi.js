import { liveRequest } from './http.js';
import { ApiError } from './errors.js';
import { mapProduct } from './catalogAdapter.js';

const get = (path, auth = false) => liveRequest('GET',path,{auth});
const send = (method,path,body,auth = false) => liveRequest(method,path,{body,auth});
const post = (path,body,auth = false) => send('POST',path,body,auth);

export function normalizeUser(data, portal = 'customer') {
  const u = data?.user || data;
  const roles = Array.isArray(u?.roles) ? u.roles : u?.role ? [u.role] : [];
  const staffRole = ['ADMIN','SUPPLIER','AGENT'].find(r => roles.includes(r));
  const role = portal === 'staff'
    ? !roles.includes('CUSTOMER') && staffRole
    : roles.includes('CUSTOMER') && !staffRole ? 'CUSTOMER' : null;
  if (!u?.id || !role) throw new ApiError('This account does not have access to this portal.',403);
  return {...u, name: u.name || u.username || 'Account', mobile: u.mobile || u.mobile_number || '', email: u.email || '', roles, role};
}
function session(data, portal) {
  if (!data?.access || !data?.refresh) throw new ApiError('The server did not return a valid session.');
  return {...data, user:normalizeUser(data,portal)};
}
export const liveAuth = {
  register: b => post('/auth/register',b),
  registrationOtp: registration_token => post('/auth/registration/otp/request',{registration_token}),
  verifyRegistration: b => post('/auth/registration/otp/verify',b),
  login: async b => session(await post('/auth/login',b),'customer'),
  requestOtp: mobile_number => post('/auth/login/otp/request',{mobile_number}),
  verifyOtp: async b => session(await post('/auth/login/otp/verify',b),'customer'),
  resetRequest: mobile_number => post('/auth/password/reset/request',{mobile_number}),
  resetVerify: b => post('/auth/password/reset/verify',b),
  resetConfirm: b => post('/auth/password/reset/confirm',b),
  staffLogin: async b => session(await post('/auth/staff/login',b),'staff'),
  me: async (portal = 'customer') => normalizeUser(await get('/auth/me',true),portal),
  logout: () => post('/auth/logout',undefined,true),
  logoutAll: () => post('/auth/logout-all',undefined,true),
  emailRequest: () => post('/auth/email/verification/request',{},true),
  emailConfirm: token => post('/auth/email/verification/confirm',{token}),
  emailChange: b => post('/auth/email/change',b,true),
};
export const arrayOf = (data,key) => {
  const rows = Array.isArray(data) ? data : data?.[key] || data?.results || data?.items;
  if (!Array.isArray(rows)) throw new ApiError('Unexpected catalog response.');
  return rows;
};
const slugify = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const liveCatalog = {
  categories: async (auth=false) => arrayOf(await get('/categories',auth),'categories'),
  brands: async (auth=false) => arrayOf(await get('/brands',auth),'brands'),
  suppliers: async () => arrayOf(await get('/suppliers',true),'suppliers'),
  products: async (auth=false) => arrayOf(await get('/products',auth),'products'),
  product: id => get('/products/'+id),
};
export const productPayload = f => ({
  name:f.name.trim(), slug: f.slug?.trim() || slugify(f.name), sku:f.sku.trim(),
  category: Number(f.category), brand: f.brand ? Number(f.brand) : null, supplier:f.supplier ? Number(f.supplier):null,
  unit:f.unit.trim(), base_price:String(f.base_price ?? f.price), minimum_order_quantity:Number(f.minimum_order_quantity || 1),
  description:f.description || '', specifications:f.specifications || {}, hsn_code:f.hsn_code || null,
  gst_percentage:f.gst_percentage === '' || f.gst_percentage == null ? null : String(f.gst_percentage),
  is_quote_required:!!f.is_quote_required, is_active:f.is_active !== false,
});
const formFiles = (files, key = 'images') => {
  const form = new FormData();
  for (const file of files) form.append(key,file);
  return form;
};
export const liveAdmin = {
  createProduct: f => post('/products/create',productPayload(f),true),
  updateProduct: (id,f) => send('PATCH','/products/update/'+id,f,true),
  deleteProduct: id => send('DELETE','/products/delete/'+id,undefined,true),
  images: async id => arrayOf(await get('/products/'+id+'/images',true),'images'),
  uploadImages: (id,files) => post('/products/'+id+'/images',formFiles(files),true),
  replaceImage: (id,imageId,file) => post('/products/'+id+'/images/'+imageId+'/replace',formFiles([file],'image'),true),
  primaryImage: (id,imageId) => post('/products/'+id+'/images/'+imageId+'/primary',{},true),
  deleteImage: (id,imageId) => send('DELETE','/products/'+id+'/images/'+imageId,undefined,true),
  editImage: (id,imageId,fields) => send('PATCH','/products/'+id+'/images/'+imageId,fields,true),
  createCategory: f => post('/categories/create',f,true),
  updateCategory:(id,f) => send('PATCH','/categories/update/'+id,f,true),
  deleteCategory:id => send('DELETE','/categories/delete/'+id,undefined,true),
  categoryImage:(id,file) => post('/categories/'+id+'/image',formFiles([file],'image'),true),
  deleteCategoryImage:id => send('DELETE','/categories/'+id+'/image',undefined,true),
  createBrand: f => post('/brands/create',f,true),
  updateBrand:(id,f) => send('PATCH','/brands/update/'+id,f,true),
  deleteBrand:id => send('DELETE','/brands/delete/'+id,undefined,true),
  brandLogo:(id,file) => post('/brands/'+id+'/logo',formFiles([file],'image'),true),
  deleteBrandLogo:id => send('DELETE','/brands/'+id+'/logo',undefined,true),
};
export const mapAdminProduct = (p,c,b) => ({...mapProduct(p,c,b), raw:p});
