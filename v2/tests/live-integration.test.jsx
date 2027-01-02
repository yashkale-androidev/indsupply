/** The transport is stubbed. These are client contract/interaction tests, not a Django or Cloudinary integration test. */
import {beforeEach,afterEach,describe,expect,it,vi} from 'vitest';
import {render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import App from '../src/App.jsx';
import {AppProviders} from '../src/context/AppContext.jsx';
import StaffApp from '../src/staff/StaffApp.jsx';
import {StaffProvider} from '../src/staff/state.jsx';
import {USE_MOCK,tokenStore,setTokenKey,liveRequest,http} from '../src/api/http.js';
import {liveAuth,liveAdmin,productPayload} from '../src/api/liveApi.js';
import {productApi} from '../src/api/services.js';

const customer={id:29,name:'Test Buyer',mobile:'+919111111111',email:'buyer@example.com',role:'CUSTOMER',is_mobile_verified:true,is_email_verified:false,account_status:'active'};
const admin={id:1,name:'Test Admin',username:'test_admin',roles:['ADMIN'],account_status:'active'};
const category={id:1,name:'Safety',slug:'safety',is_active:true};
const product={id:7,name:'Safety Helmet',sku:'HELMET-7',slug:'safety-helmet',category:1,brand:null,base_price:'450.00',minimum_order_quantity:2,unit:'piece',is_active:true,primary_image_url:'https://example.invalid/helmet.webp',images:[{id:1,image_url:'https://example.invalid/helmet.webp',is_primary:true,sort_order:0}]};
const result=(data,status=200)=>({ok:status>=200&&status<300,status,json:async()=>data});
const parse=(url,options)=>({path:new URL(url,'http://localhost').pathname.replace(/^\/api/,'').replace(/\/$/,''),method:options.method,body:options.body instanceof FormData?options.body:options.body?JSON.parse(options.body):undefined,headers:options.headers});
const renderCustomer=path=>render(<MemoryRouter initialEntries={[path]}><AppProviders><App/></AppProviders></MemoryRouter>);
const renderStaff=path=>render(<MemoryRouter initialEntries={[path]}><StaffProvider><StaffApp/></StaffProvider></MemoryRouter>);
let requests, staffRole, products, images, verifyFails;
const setupFetch=()=>vi.stubGlobal('fetch',vi.fn(async(url,options)=>{
  const r=parse(url,options);requests.push(r);
  const {path,method,body}=r;
  if(path==='/categories')return result([category]);
  if(path==='/brands'||path==='/suppliers')return result([]);
  if(path==='/products'&&method==='GET')return result(products);
  if(path==='/products/7')return result(product);
  if(path==='/auth/register')return result({registration_token:'reg-token'},201);
  if(path==='/auth/registration/otp/request'||path==='/auth/login/otp/request'||path==='/auth/password/reset/request')return result({challenge_id:'challenge-1',expires_in:300,resend_after:60});
  if(path==='/auth/registration/otp/verify')return result({message:'Activated'});
  if(path==='/auth/login'||path==='/auth/login/otp/verify')return verifyFails?result({detail:'Invalid credentials.'},401):result({access:'customer-access',refresh:'customer-refresh',user:customer});
  if(path==='/auth/staff/login')return result({access:'staff-access',refresh:'staff-refresh',user:{...admin,roles:[staffRole]}});
  if(path==='/auth/me')return result({user:r.headers.Authorization==='Bearer staff-access'?{...admin,roles:[staffRole]}:{...customer,roles:['CUSTOMER']}});
  if(path==='/auth/session/activity'||path==='/auth/logout'||path==='/auth/logout-all'||path==='/auth/email/verification/request'||path==='/auth/email/verification/confirm'||path==='/auth/email/change')return result({message:'Success'});
  if(path==='/auth/password/reset/verify')return result({reset_token:'reset-token'});
  if(path==='/auth/password/reset/confirm')return result({message:'Password reset successful'});
  if(path==='/products/create'){const p={...body,id:8};products.push(p);return result(p,201);}
  if(path==='/products/8/images'&&method==='POST'){images.push({id:2,image_url:'https://example.invalid/new.webp',is_primary:true,sort_order:0});return result({images},201);}
  if(path==='/products/8/images')return result({images});
  return result({detail:'Not implemented in fixture: '+path},404);
}));
describe.runIf(!USE_MOCK)('live frontend contract',()=>{
  beforeEach(()=>{setTokenKey('indsupply_token');requests=[];staffRole='ADMIN';products=[product];images=[];verifyFails=false;setupFetch();});
  afterEach(()=>{vi.unstubAllGlobals();tokenStore.clear();setTokenKey('indsupply_token');});
  it('registers then verifies OTP without logging in prematurely',async()=>{
    const u=userEvent.setup();renderCustomer('/login');
    const form=screen.getByRole('heading',{name:'Register'}).closest('form');
    await u.type(within(form).getByLabelText('Full name'),'Test Buyer');
    await u.type(within(form).getByLabelText('Company name'),'Test Company');
    await u.type(within(form).getByLabelText('Mobile number'),'9111111111');
    await u.type(within(form).getByLabelText('Password'),'ExamplePassword123!');
    await u.click(within(form).getByRole('checkbox'));
    await u.click(within(form).getByRole('button',{name:'Create account'}));
    await screen.findByRole('heading',{name:'Verify your mobile number'});
    expect(requests.find(r=>r.path==='/auth/register').body).toMatchObject({name:'Test Buyer',mobile:'9111111111',accept_terms:true});
    expect(requests.find(r=>r.path==='/auth/registration/otp/request').body).toEqual({registration_token:'reg-token'});
    expect(tokenStore.get()).toBeNull();
    await u.type(screen.getByLabelText('6-digit OTP'),'123456');
    await u.click(screen.getByRole('button',{name:'Verify OTP'}));
    expect(await screen.findByText(/Your account is active/)).toBeInTheDocument();
    expect(requests.find(r=>r.path==='/auth/registration/otp/verify').body).toEqual({registration_token:'reg-token',challenge_id:'challenge-1',otp:'123456'});
    expect(tokenStore.get()).toBeNull();
  });
  it('logs in by password and stores the returned session in the customer portal',async()=>{
    const u=userEvent.setup();renderCustomer('/login');
    const form=screen.getByRole('heading',{name:'Login'}).closest('form');
    await u.type(within(form).getByLabelText('Mobile number / Email'),'9111111111');
    await u.type(within(form).getByLabelText('Password'),'ExamplePassword123!');
    await u.click(within(form).getByRole('button',{name:'Login'}));
    await waitFor(()=>expect(tokenStore.get()).toBe('customer-access'));
    expect(tokenStore.refresh()).toBe('customer-refresh');
    expect(requests.find(r=>r.path==='/auth/login').body.identifier).toBe('9111111111');
    expect(requests.some(r=>r.path==='/cart')).toBe(false);
  });
  it('uses the OTP login challenge and mobile_number contract',async()=>{
    const u=userEvent.setup();renderCustomer('/login');await u.click(screen.getByRole('button',{name:'Login with OTP'}));
    await u.type(screen.getByLabelText('Registered mobile number'),'9111111111');await u.click(screen.getByRole('button',{name:'Send OTP'}));
    await u.type(await screen.findByLabelText('6-digit OTP'),'123456');await u.click(screen.getByRole('button',{name:'Verify OTP'}));
    await waitFor(()=>expect(tokenStore.get()).toBe('customer-access'));
    expect(requests.find(r=>r.path==='/auth/login/otp/verify').body).toEqual({mobile_number:'9111111111',challenge_id:'challenge-1',otp:'123456'});
  });
  it('runs the password recovery steps',async()=>{
    const u=userEvent.setup();renderCustomer('/login');await u.click(screen.getByRole('button',{name:'Forgot password?'}));
    await u.type(screen.getByLabelText('Registered mobile number'),'9111111111');await u.click(screen.getByRole('button',{name:'Send OTP'}));
    await u.type(await screen.findByLabelText('6-digit OTP'),'123456');await u.click(screen.getByRole('button',{name:'Verify OTP'}));
    await u.type(await screen.findByLabelText('New password'),'AnotherPassword123!');
    await u.type(screen.getByLabelText('Confirm new password'),'AnotherPassword123!');
    await u.click(screen.getByRole('button',{name:'Reset password'}));
    expect(await screen.findByText(/Password reset successful/)).toBeInTheDocument();
    expect(requests.find(r=>r.path==='/auth/password/reset/confirm').body).toMatchObject({reset_token:'reset-token',new_password:'AnotherPassword123!',confirm_password:'AnotherPassword123!'});
  });
  it('loads customer security from the protected me endpoint and requests email verification',async()=>{
    tokenStore.setSession({access:'customer-access',refresh:'customer-refresh'});
    const u=userEvent.setup();renderCustomer('/account/security');
    expect(await screen.findByRole('heading',{name:'Account security'})).toBeInTheDocument();
    const nav=screen.getByRole('navigation',{name:'My account'});for(const title of ['Profile information','Business & GST','Saved addresses','My Orders','My Quotations','Wishlist','Security','Help & Support'])expect(within(nav).getByRole('link',{name:title})).toBeInTheDocument();
    for(const title of ['Business & GST','Saved addresses','My Orders','My Quotations','Wishlist']){await u.click(within(nav).getByRole('link',{name:title}));expect(await screen.findByRole('heading',{name:title})).toBeInTheDocument();}
    await u.click(within(nav).getByRole('link',{name:'Security'}));
    await u.click(screen.getByRole('button',{name:'Verify email'}));
    await waitFor(()=>expect(requests.find(r=>r.path==='/auth/email/verification/request')?.headers.Authorization).toBe('Bearer customer-access'));
  });
  it('staff logs in with username, creates product and uploads multipart image after receiving id',async()=>{
    setTokenKey('indsupply_staff_token');
    const u=userEvent.setup();renderStaff('/login');
    await u.click(screen.getByRole('radio',{name:/Admin/}));
    await u.type(screen.getByLabelText('Staff username'),'test_admin');await u.type(screen.getByLabelText('Password'),'ExamplePassword123!');
    await u.click(screen.getByRole('button',{name:'Login'}));
    await screen.findByRole('heading',{name:'Dashboard'});
    const nav=screen.getByRole('navigation',{name:'Admin'}); for(const label of ['Dashboard','Orders','Products','Categories','Brands','Delivery agents','Payments','Customers'])expect(within(nav).getByRole('link',{name:label})).toBeInTheDocument();
    expect(screen.getByText('New orders to confirm')).toBeInTheDocument();
    for(const [label,title] of [['Orders','Orders'],['Delivery agents','Delivery agents'],['Payments','Payments'],['Customers','Customers']]){await u.click(within(nav).getByRole('link',{name:label}));expect(await screen.findByRole('heading',{name:title})).toBeInTheDocument();}
    await u.click(within(nav).getByRole('link',{name:'Dashboard'}));
    expect(requests.find(r=>r.path==='/auth/staff/login').body).toEqual({username:'test_admin',password:'ExamplePassword123!'});
    const link=await screen.findByRole('link',{name:'Manage products and images'});await u.click(link);
    await waitFor(()=>expect(screen.getByRole('button',{name:'Add product'})).toBeEnabled());
    await u.click(screen.getByRole('button',{name:'Add product'}));
    await u.type(screen.getByLabelText('Product name'),'Demo Bolt');await u.type(screen.getByLabelText('SKU'),'BOLT-8');
    await u.type(screen.getByLabelText('Base price (₹)'),'25');
    await u.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Add product'}));
    await screen.findByLabelText('Choose product images');
    const file=new File(['example'],'bolt.png',{type:'image/png'});
    await u.upload(screen.getByLabelText('Choose product images'),file);
    await u.click(screen.getByRole('button',{name:'Upload images'}));
    await waitFor(()=>expect(requests.some(r=>r.path==='/products/8/images'&&r.method==='POST')).toBe(true));
    const create=requests.find(r=>r.path==='/products/create');
    expect(create.body).toMatchObject({name:'Demo Bolt',sku:'BOLT-8',category:1,base_price:'25',minimum_order_quantity:1});
    const upload=requests.find(r=>r.path==='/products/8/images'&&r.method==='POST');
    expect(upload.body.getAll('images')[0].name).toBe('bolt.png');
    expect(upload.headers.Authorization).toBe('Bearer staff-access');
    expect(upload.headers['Content-Type']).toBeUndefined();
    expect(await screen.findByText('Primary')).toBeInTheDocument();
  });
  it('routes a supplier to their own dashboard without admin operations',async()=>{
    setTokenKey('indsupply_staff_token');staffRole='SUPPLIER';
    const u=userEvent.setup();renderStaff('/login');await u.click(screen.getByRole('radio',{name:/Supplier/}));await u.type(screen.getByLabelText('Staff username'),'supplier');await u.type(screen.getByLabelText('Password'),'ExamplePassword123!');
    await u.click(screen.getByRole('button',{name:'Login'}));expect(await screen.findByRole('heading',{name:'Supplier dashboard'})).toBeInTheDocument();
    expect(screen.queryByRole('link',{name:'Products'})).toBeNull();
    expect(requests.some(r=>r.path==='/products')).toBe(false);
  });
  it('restores delivery login and delivery dashboard without fake data',async()=>{
    setTokenKey('indsupply_staff_token');staffRole='AGENT';
    const u=userEvent.setup();renderStaff('/login');
    await u.click(screen.getByRole('radio',{name:/Delivery agent/}));
    await u.type(screen.getByLabelText('Staff username'),'agent');await u.type(screen.getByLabelText('Password'),'ExamplePassword123!');
    await u.click(screen.getByRole('button',{name:'Login'}));
    expect(await screen.findByText('Deliveries not connected')).toBeInTheDocument();
    expect(screen.getByRole('tab',{name:'Completed'})).toBeInTheDocument();
    expect(requests.some(r=>r.path==='/delivery/orders')).toBe(false);
  });
  it('does not grant selected role when the backend returns a different role',async()=>{
    setTokenKey('indsupply_staff_token');staffRole='SUPPLIER';
    const u=userEvent.setup();renderStaff('/login');
    await u.click(screen.getByRole('radio',{name:/Admin/}));
    await u.type(screen.getByLabelText('Staff username'),'supplier');await u.type(screen.getByLabelText('Password'),'ExamplePassword123!');
    await u.click(screen.getByRole('button',{name:'Login'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('different role');
    expect(tokenStore.get()).toBeNull();
    expect(requests.some(r=>r.path==='/auth/logout')).toBe(true);
  });
  it('uses primary images and does not invent inventory',async()=>{
    const p=await productApi.get(7);expect(p.imageUrl).toBe(product.primary_image_url);expect(p.moq).toBe(2);expect(p.stockUnknown).toBe(true);
    expect((await productApi.list()).items[0].imageUrl).toBe(product.primary_image_url);
  });
  it('rotates refresh once for concurrent expired requests',async()=>{
    tokenStore.setSession({access:'old',refresh:'old-refresh'});
    let rotations=0;
    vi.stubGlobal('fetch',vi.fn(async(url,opts)=>{
      const r=parse(url,opts);
      if(r.path==='/auth/refresh'){rotations++;expect(r.body.refresh).toBe('old-refresh');return result({access:'new',refresh:'new-refresh'});}
      return r.headers.Authorization==='Bearer old'?result({detail:'Expired'},401):result({user:customer});
    }));
    await Promise.all([liveAuth.me(),liveAuth.me()]);expect(rotations).toBe(1);expect(tokenStore.refresh()).toBe('new-refresh');
  });
  it('does not fall back to mock for an unfinished module',async()=>{
    await expect(http.post('/payments/create',{orderId:1})).rejects.toMatchObject({status:501});expect(requests).toHaveLength(0);
  });
});
