import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { liveAuth } from '../api/liveApi.js';
import { tokenStore } from '../api/http.js';
import { useAuth } from '../context/AppContext.jsx';
import { Icon } from '../components/icons.jsx';
import { Button, Card, Field, Modal } from '../components/ui.jsx';
import { Alert, PasswordField } from './LiveAuth.jsx';
import Orders from './Orders.jsx';

const SECTIONS = [
  ['profile','Profile information','user'], ['business','Business & GST','building'],
  ['addresses','Saved addresses','pin'], ['orders','My Orders','box'],
  ['quotations','My Quotations','file'], ['wishlist','Wishlist','heart'], ['security','Security','shield']
];
const neutral = 'w-full !border-edge !font-medium';
const Pending = ({children}) => <p className="rounded-lg bg-brand-50 p-3 text-sm text-muted">{children}</p>;

export default function AccountSecurity({section='security'}) {
  const {user,setUser,signOut}=useAuth();
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const [notice,setNotice]=useState('');
  const [change,setChange]=useState(false);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const run=async fn=>{setBusy(true);setError(null);setNotice('');try{await fn();}catch(e){setError(e);}finally{setBusy(false);}};
  const nav='flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-brand-50';
  const heading=section==='security'?'Account security':SECTIONS.find(x=>x[0]===section)?.[1];
  const masked=user.mobile? user.mobile.replace(/(\+\d{2})\d{7}(\d{3})$/, '$1 XXXXX XX$2'):'Not provided';
  const field=(name,label,value)=> <Field name={name} label={label} value={value||''} placeholder="Not available" readOnly/>;
  return <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
    <Card className="grid gap-4 p-3 sm:p-5 md:grid-cols-[185px_minmax(0,1fr)] md:gap-7">
      <nav aria-label="My account" className="grid h-fit grid-cols-2 gap-1 md:flex md:flex-col">
        {SECTIONS.map(([id,label,icon])=><NavLink key={id} to={'/account/'+id} end className={({isActive})=>nav+(isActive?' bg-brand-100 font-semibold text-[#765000]':'')}><Icon name={icon} size={17} className="shrink-0"/>{label}</NavLink>)}
        <Link to="/contact" className={nav}><Icon name="headset" size={17}/>Help &amp; Support</Link>
        <button type="button" onClick={signOut} className={nav+' text-left'}><Icon name="logout" size={17}/>Logout</button>
      </nav>
      <div className="min-w-0 space-y-5 px-2 pb-3 pt-1 sm:px-3 md:pl-0">
        {section!=='orders'&&<h2 className="font-display text-xl font-semibold">{heading}</h2>}
        <Alert error={error}/>{notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {section==='profile'?<>
          <div className="grid gap-4 sm:grid-cols-2">{field('name','Full name',user.name)}{field('company','Company name',user.company)}{field('mobile','Mobile number',user.mobile)}{field('email','Email address',user.email)}</div>
          <Pending>Profile editing API not connected yet. You can manage email and password in Security.</Pending>
          <Button disabled>Save changes</Button> <Button as={Link} to="/account/security" variant="outline">Account security</Button>
        </>:section==='business'?<>
          <div className="grid gap-4">{field('company','Company name',user.company)}{field('gstLegalName','GST registered legal name',user.gstLegalName)}{field('gstin','GSTIN',user.gstin)}{field('pan','PAN',user.pan)}</div>
          <Pending>Business and GST management APIs are pending.</Pending><Button disabled>Save changes</Button>
        </>:section==='addresses'?<>
          <Pending>Saved addresses API not connected yet.</Pending><Button disabled>Add address</Button>
          <div className="grid gap-4 sm:grid-cols-2">{field('line1','Address',user.address?.line1)}{field('city','City',user.address?.city)}{field('state','State',user.address?.state)}{field('pincode','Pincode',user.address?.pincode)}</div>
        </>:section==='orders'?<Orders embedded/>:section==='quotations'?<>
          <Pending>Request for quotation and quotation history APIs are pending.</Pending><Button disabled>Request quotation</Button>
        </>:section==='wishlist'?<>
          <Pending>Wishlist API not connected yet.</Pending><Button as={Link} to="/products" variant="outline">Browse products</Button>
        </>:<>
        <section className="space-y-2 border-b pb-5"><p className="text-sm text-muted">Mobile number</p><p className="font-semibold">{masked}</p><p className={'flex items-center gap-2 text-sm '+(user.is_mobile_verified?'text-emerald-700':'text-muted')}>{user.is_mobile_verified?<><Icon name="circleCheck" size={16}/>Verified</>:'Not verified'}</p></section>
        <section className="space-y-3 border-b pb-5"><p className="text-sm text-muted">Email address</p><p>{user.email||'Not provided'}</p><p className={'text-sm '+(user.is_email_verified?'text-emerald-700':'text-muted')}>{user.is_email_verified?'✓ Verified':'Not verified'}</p>
          {user.email&&!user.is_email_verified&&<Button variant="outline" className={neutral} disabled={busy} onClick={()=>run(async()=>{const r=await liveAuth.emailRequest();setNotice(r?.message||'Verification email requested. Open the link to verify.');})}>Verify email</Button>}
          <button type="button" className="mr-4 text-sm underline" disabled={busy} onClick={()=>{setChange(true);setError(null);}}>Change email</button>
          <button type="button" className="text-sm underline" disabled={busy} onClick={()=>run(async()=>{setUser(await liveAuth.me());setNotice('Account status refreshed.');})}>Refresh verification status</button>
        </section>
        <section className="space-y-3 border-b pb-5"><h3 className="font-semibold">Password</h3><Button variant="outline" className={neutral} as={Link} to="/login" state={{resetPassword:true}}>Change password</Button></section>
        <section className="space-y-2 border-b pb-5"><h3 className="font-semibold">Account status</h3><p className={'flex items-center gap-2 text-sm '+(user.account_status==='active'?'text-emerald-700':'text-muted')}>{user.account_status==='active'?<><Icon name="circleCheck" size={16}/>Active</>:user.account_status||'Unknown'}</p></section>
        <section className="space-y-3"><h3 className="font-semibold">Manage active sessions</h3><Button variant="outline" className={neutral} disabled={busy} onClick={()=>{if(window.confirm('Log out from all devices?'))run(async()=>{await liveAuth.logoutAll();tokenStore.clear();setUser(null);navigate('/login',{replace:true});});}}>Logout all devices</Button></section>
        </>}
      </div>
    </Card>
    <Modal open={change} onClose={()=>{if(!busy){setChange(false);setPassword('');}}} title="Change email address"><form className="space-y-4" onSubmit={e=>{e.preventDefault();run(async()=>{const r=await liveAuth.emailChange({new_email:email.trim(),current_password:password});setPassword('');setEmail('');setChange(false);setNotice(r?.message||'Open the verification link sent to the new email.');});}}>
      <Field name="new_email" type="email" label="New email address" required value={email} onChange={e=>setEmail(e.target.value)}/><PasswordField name="current_password" label="Current password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/><Alert error={error}/><Button type="submit" disabled={busy}>Request email change</Button>
    </form></Modal>
  </div>;
}
