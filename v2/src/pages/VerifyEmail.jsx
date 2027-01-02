import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { liveAuth } from '../api/liveApi.js';
import { useAuth } from '../context/AppContext.jsx';
import { Button,Card } from '../components/ui.jsx';
import { Alert } from './LiveAuth.jsx';

export default function VerifyEmail(){
  const {user,setUser}=useAuth();
  const [token,setToken]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('token')||'');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const [done,setDone]=useState(false);
  useEffect(()=>{if(window.location.hash)window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);},[]);
  const confirm=async()=>{setBusy(true);setError(null);try{await liveAuth.emailConfirm(token);setDone(true);setToken('');if(user)await liveAuth.me().then(setUser).catch(()=>{});}catch(e){setError(e);}finally{setBusy(false);}};
  return <div className="mx-auto max-w-lg px-4 py-10"><Card className="space-y-4 p-6"><h1 className="font-display text-2xl font-bold">Verify email address</h1><Alert error={error}/>
    {done?<p role="status" className="text-emerald-700">Email verification successful.</p>:token?<><p className="text-sm text-muted">Confirm your email address to complete verification.</p><Button disabled={busy} className="w-full" onClick={confirm}>{busy?'Verifying…':'Verify email'}</Button></>:<p className="text-sm text-muted">Verification link missing. Request a new link from account security.</p>}
    <Button as={Link} variant="outline" className="w-full" to={user?'/account/security':'/login'}>{user?'Account security':'Login'}</Button>
  </Card></div>;
}
