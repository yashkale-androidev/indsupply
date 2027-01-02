import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { liveAuth } from '../api/liveApi.js';
import { tokenStore } from '../api/http.js';
import { useAuth } from '../context/AppContext.jsx';
import { Button, Card, Field } from '../components/ui.jsx';
import { Icon } from '../components/icons.jsx';
import { useDocumentTitle } from '../lib/useDocumentTitle.js';

export function PasswordField({label, ...props}) {
  const [visible,setVisible] = useState(false);
  return <div className="relative">
    <Field label={label} type={visible?'text':'password'} className="[&_input]:pr-12" {...props}/>
    <button type="button" aria-label={visible?'Hide password':'Show password'} className="absolute right-1 top-[1.85rem] grid size-10 place-items-center rounded-lg text-muted" onClick={()=>setVisible(!visible)}><Icon name={visible?'eyeOff':'eye'} size={18}/></button>
  </div>;
}
export const Alert = ({error}) => error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{error.message || error}</p> : null;
const fmt = n => Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const maskMobile = value => String(value || '').replace(/.(?=.{3})/g, x => /\d/.test(x) ? 'X' : x);
const challengeState = data => {
  if (!data?.challenge_id) throw new Error('No OTP challenge received. Please try again.');
  return {...data, resendAt:Date.now()+1000*(data.resend_after ?? 60), expiresAt:Date.now()+1000*(data.expires_in ?? 300)};
};
function OtpCard({ title, mobile, challenge, busy, error, onVerify, onResend, onBack, backLabel='Go back' }) {
  const [otp,setOtp] = useState('');
  const [now,setNow] = useState(Date.now());
  useEffect(()=>{setOtp('');setNow(Date.now());},[challenge.challenge_id]);
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t);},[]);
  const resend = Math.max(0,Math.ceil((challenge.resendAt-now)/1000));
  const expiry = Math.max(0,Math.ceil((challenge.expiresAt-now)/1000));
  return <form onSubmit={e=>{e.preventDefault();onVerify(otp);}} className="space-y-4 p-5 text-center sm:p-8">
    <Icon name="phone" size={32} className="mx-auto"/>
    <h1 className="font-display text-2xl font-bold">{title}</h1>
    <p className="text-sm text-muted">Enter the 6-digit OTP sent to {maskMobile(mobile)}.</p>
    <div className="relative mx-auto w-fit max-w-full">
      <div aria-hidden="true" className="flex gap-2">{Array.from({length:6},(_,i)=><span key={i} className="grid size-10 place-items-center rounded-lg border bg-white text-xl sm:size-12">{otp[i] || '–'}</span>)}</div>
      <input aria-label="6-digit OTP" name="otp" autoComplete="one-time-code" inputMode="numeric" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} maxLength={6} className="absolute inset-0 h-full w-full cursor-text rounded-lg opacity-0 focus:opacity-[0.01]" autoFocus/>
    </div>
    <p className="text-sm text-muted">{expiry ? 'OTP valid for '+fmt(expiry) : 'OTP expired. Request a new code.'}</p>
    <Alert error={error}/>
    <Button type="submit" className="w-full" disabled={busy || otp.length!==6 || !expiry}>{busy?'Please wait…':'Verify OTP'}</Button>
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm">Didn't receive OTP? <button type="button" disabled={busy || resend>0} onClick={onResend} className="font-semibold underline disabled:no-underline disabled:opacity-60">{resend?'Resend in '+fmt(resend):'Resend OTP'}</button></div>
    <button type="button" disabled={busy} className="text-sm text-muted underline" onClick={onBack}>{backLabel}</button>
  </form>;
}
const initialReg={name:'',company:'',mobile:'',email:'',password:'',accept_terms:false};

export default function LiveAuth() {
  useDocumentTitle('Login / Register');
  const {user,authReady,signIn,setUser}=useAuth();
  const location=useLocation();
  const navigate=useNavigate();
  const from=typeof location.state?.from === 'string' && /^\/(?!\/)/.test(location.state.from) && !location.state.from.startsWith('/staff') && !location.state.from.startsWith('/admin') ? location.state.from : '/';
  const [tab,setTab]=useState('login');
  const [mode,setMode]=useState('password');
  const [login,setLogin]=useState({identifier:'',password:''});
  const [reg,setReg]=useState(initialReg);
  const [registrationToken,setRegistrationToken]=useState('');
  const [challenge,setChallenge]=useState(null);
  const [mobile,setMobile]=useState('');
  const [resetToken,setResetToken]=useState('');
  const [passwords,setPasswords]=useState({new_password:'',confirm_password:''});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const [notice,setNotice]=useState('');
  const resetFromProfile=location.state?.resetPassword;

  useEffect(()=>{if(resetFromProfile){setMode('reset-mobile');setMobile(user?.mobile || '');}},[resetFromProfile,user?.mobile]);
  const resetView=()=>{setMode('password');setChallenge(null);setResetToken('');setPasswords({new_password:'',confirm_password:''});setError(null);setRegistrationToken('');};
  const run=async fn=>{if(busy)return;setBusy(true);setError(null);setNotice('');try{await fn();}catch(e){setError(e);}finally{setBusy(false);}};
  const finish=data=>{signIn(data);navigate(from,{replace:true});};
  const changeMode=next=>{setMode(next);setError(null);setNotice('');setChallenge(null);setMobile(login.identifier.includes('@')?'':login.identifier);};
  const loginOtp=()=>run(async()=>{setChallenge(challengeState(await liveAuth.requestOtp(mobile.trim())));setMode('login-verify');});
  const resetOtp=()=>run(async()=>{setChallenge(challengeState(await liveAuth.resetRequest(mobile.trim())));setMode('reset-verify');});
  const registrationOtp=token=>run(async()=>{setChallenge(challengeState(await liveAuth.registrationOtp(token)));setMode('register-verify');});
  const registrationSubmit=e=>{e.preventDefault();run(async()=>{
    if(!reg.accept_terms)throw new Error('Accept the Terms & Conditions to continue.');
    const data=await liveAuth.register({...reg,name:reg.name.trim(),company:reg.company.trim(),mobile:reg.mobile.trim(),email:reg.email.trim()});
    if(!data.registration_token)throw new Error('Registration response did not include a verification token.');
    setRegistrationToken(data.registration_token);
    setReg(r=>({...r,password:''}));
    setMobile(reg.mobile.trim());setMode('register-pending');
    setChallenge(challengeState(await liveAuth.registrationOtp(data.registration_token)));setMode('register-verify');
  });};
  const verify=otp=>run(async()=>{
    const b={challenge_id:challenge.challenge_id,otp};
    if(mode==='register-verify'){
      await liveAuth.verifyRegistration({...b,registration_token:registrationToken});
      setLogin({identifier:mobile,password:''});setReg(initialReg);resetView();setTab('login');setNotice('Mobile verified. Your account is active. Log in to continue.');
    }else if(mode==='login-verify'){
      finish(await liveAuth.verifyOtp({...b,mobile_number:mobile.trim()}));
    }else{
      const data=await liveAuth.resetVerify({...b,mobile_number:mobile.trim()});
      if(!data.reset_token)throw new Error('No password reset token received.');
      setResetToken(data.reset_token);setChallenge(null);setMode('reset-password');
    }
  });
  const resetSubmit=e=>{e.preventDefault();run(async()=>{
    if(passwords.new_password!==passwords.confirm_password)throw new Error('Passwords do not match.');
    await liveAuth.resetConfirm({reset_token:resetToken,...passwords});
    // The backend revokes every session on a successful password reset.
    tokenStore.clear();
    if(user){setUser(null);navigate('/login',{replace:true,state:null});}
    setLogin({identifier:mobile,password:''});resetView();setNotice('Password reset successful. Log in with your new password.');
  });};
  if(!authReady)return <div className="p-8 text-center">Loading account…</div>;
  if(user && !resetFromProfile)return <Navigate to={from} replace/>;
  const isOtp=mode.endsWith('-verify') && challenge;
  const fieldError=k=>error?.details?.[k];
  const mobileForm=mode==='login-mobile'||mode==='reset-mobile';
  const special=mode!=='password';
  return <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-10">
    {special?<Card className="mx-auto max-w-lg">
      {isOtp?<OtpCard title={mode==='register-verify'?'Verify your mobile number':mode==='reset-verify'?'Verify your reset OTP':'Login with OTP'} mobile={mobile} challenge={challenge} busy={busy} error={error} onVerify={verify}
        onResend={()=>mode==='register-verify'?registrationOtp(registrationToken):mode==='reset-verify'?resetOtp():loginOtp()} onBack={()=>{if(mode==='register-verify'){setMode('register-pending');setChallenge(null);setError(null);}else{setMode(mode==='reset-verify'?'reset-mobile':'login-mobile');setChallenge(null);setError(null);}}} backLabel={mode==='register-verify'?'Back to registration verification':'Change mobile number'}/>:null}
      {mobileForm&&<form className="space-y-4 p-5 sm:p-8" onSubmit={e=>{e.preventDefault();mode==='reset-mobile'?resetOtp():loginOtp();}}>
        <h1 className="font-display text-2xl font-bold">{mode==='reset-mobile'?'Forgot password?':'Login with OTP'}</h1>
        <Field name="mobile_number" label="Registered mobile number" placeholder="+91 or 10-digit mobile" autoComplete="tel" inputMode="tel" required value={mobile} onChange={e=>setMobile(e.target.value)} error={fieldError('mobile_number')}/>
        <Alert error={error}/><Button type="submit" className="w-full" disabled={busy||!mobile.trim()}>{busy?'Sending…':'Send OTP'}</Button>
        {resetFromProfile?<Link to="/account/security" className="block text-center text-sm underline">Back to security</Link>:<button type="button" className="w-full text-sm underline" onClick={resetView}>Back to login</button>}
      </form>}
      {mode==='register-pending'&&<div className="space-y-4 p-5 sm:p-8"><h1 className="font-display text-2xl font-bold">Verify your mobile number</h1><p className="text-sm text-muted">Account created. Complete mobile verification to activate it.</p><Alert error={error}/><Button className="w-full" disabled={busy} onClick={()=>registrationOtp(registrationToken)}>Send verification OTP</Button><button type="button" className="w-full text-sm underline" onClick={()=>{resetView();setTab('register');}}>Back to registration</button></div>}
      {mode==='reset-password'&&<form onSubmit={resetSubmit} className="space-y-4 p-5 sm:p-8"><h1 className="font-display text-2xl font-bold">Reset password</h1>
        <PasswordField name="new_password" label="New password" autoComplete="new-password" required value={passwords.new_password} onChange={e=>setPasswords({...passwords,new_password:e.target.value})} error={fieldError('new_password')}/>
        <PasswordField name="confirm_password" label="Confirm new password" autoComplete="new-password" required value={passwords.confirm_password} onChange={e=>setPasswords({...passwords,confirm_password:e.target.value})} error={fieldError('confirm_password')}/>
        <Alert error={error}/><Button type="submit" className="w-full" disabled={busy}>{busy?'Resetting…':'Reset password'}</Button>
      </form>}
    </Card>:<>
      <div role="tablist" aria-label="Login or register" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-brand-100 p-1 md:hidden">{['login','register'].map(t=><button type="button" role="tab" aria-selected={tab===t} key={t} className={'min-h-11 rounded-lg text-sm font-semibold '+(tab===t?'bg-white shadow-soft':'text-muted')} onClick={()=>{setTab(t);setError(null);}}>{t==='login'?'Login':'Register'}</button>)}</div>
      {notice&&<p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <Card className="grid md:grid-cols-2 md:divide-x">
        <form className={'space-y-4 p-5 sm:p-8 '+(tab!=='login'?'hidden md:block':'')} onSubmit={e=>{e.preventDefault();setTab('login');run(async()=>finish(await liveAuth.login({identifier:login.identifier.trim(),password:login.password})));}}>
          <h1 className="font-display text-2xl font-bold">Login</h1>
          <Field name="identifier" label="Mobile number / Email" placeholder="Enter mobile number or email" autoComplete="username" required value={login.identifier} onChange={e=>setLogin({...login,identifier:e.target.value})} error={tab==='login'?fieldError('identifier'):null}/>
          <PasswordField name="password" label="Password" placeholder="Enter password" autoComplete="current-password" required value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/>
          <div className="text-right"><button type="button" onClick={()=>changeMode('reset-mobile')} className="text-sm underline">Forgot password?</button></div>
          {tab==='login'&&<Alert error={error}/>}
          <Button type="submit" className="w-full" disabled={busy}>{busy?'Please wait…':'Login'}</Button>
          <Button className="w-full" variant="outline" onClick={()=>changeMode('login-mobile')}>Login with OTP</Button>
          <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-edge"/>OR<span className="h-px flex-1 bg-edge"/></div>
          <Button className="w-full" variant="outline" disabled><span className="text-blue-600">G</span> Continue with Google</Button>
          <p className="text-center text-xs text-muted">Google login is not available yet.</p>
        </form>
        <form className={'space-y-4 border-t p-5 sm:p-8 md:border-t-0 '+(tab!=='register'?'hidden md:block':'')} onSubmit={e=>{setTab('register');registrationSubmit(e);}}>
          <h2 className="font-display text-2xl font-bold">Register</h2>
          {[['name','Full name','name'],['company','Company name','organization'],['mobile','Mobile number','tel'],['email','Email address (optional)','email']].map(([k,l,a])=><Field key={k} name={'reg-'+k} label={l} autoComplete={a} required={k!=='email'} type={k==='email'?'email':k==='mobile'?'tel':'text'} value={reg[k]} onChange={e=>setReg({...reg,[k]:e.target.value})} error={tab==='register'?fieldError(k):null}/>)}
          <PasswordField name="reg-password" label="Password" autoComplete="new-password" required value={reg.password} onChange={e=>setReg({...reg,password:e.target.value})} error={tab==='register'?fieldError('password'):null}/>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 accent-navy" checked={reg.accept_terms} onChange={e=>setReg({...reg,accept_terms:e.target.checked})}/>I agree to the Terms &amp; Conditions</label>
          {tab==='register'&&<Alert error={error}/>}
          <Button type="submit" className="w-full" disabled={busy}>{busy?'Creating account…':'Create account'}</Button>
        </form>
      </Card>
    </>}
  </div>;
}
