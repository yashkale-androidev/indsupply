import { Link, NavLink, useLocation } from 'react-router-dom';
import { liveCatalog } from '../../api/liveApi.js';
import { Button,Card,Loading,ErrorState } from '../../components/ui.jsx';
import { useStaff,useLoad } from '../state.jsx';
import { PageHead,StatCard,SIcon } from '../ui.jsx';

export function LiveCatalogSummary(){
  const {data,loading,error,reload}=useLoad(()=>Promise.all([liveCatalog.products(true),liveCatalog.categories(true),liveCatalog.brands(true)]),[]);
  return <section className="mt-6"><h2 className="mb-3 font-display text-lg font-semibold">Catalog overview</h2>{loading&&!data?<Loading/>:error?<ErrorState error={error} onRetry={reload}/>:data&&<div className="grid gap-4 sm:grid-cols-3">
    <StatCard label="Products" value={data[0].length} icon="boxes" to="/products"/>
    <StatCard label="Categories" value={data[1].length} icon="tags" to="/categories"/>
    <StatCard label="Brands" value={data[2].length} icon="tags" to="/brands"/>
  </div>}<Card className="mt-6 space-y-3 p-5"><h2 className="font-display text-lg font-semibold">Manage catalog</h2><Button as={Link} to="/products">Manage products and images</Button></Card></section>;
}

const SUPPLIER_NAV = [
  ['', 'Dashboard','dashboard'], ['products','My Products','boxes'], ['inventory','Inventory','box'],
  ['quotations','RFQs & Quotations','file'], ['orders','Assigned Orders','orders'], ['shipments','Shipments','truck'],
  ['settlements','Settlements','wallet'], ['account','Account','user']
];
export function RoleHome(){
  const {user,signOut}=useStaff();
  const path=useLocation().pathname;
  const section=SUPPLIER_NAV.find(([key])=>path==='/supplier'+(key?'/'+key:''))||SUPPLIER_NAV[0];
  return <div className="min-h-screen lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
    <aside className="bg-navy p-4 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:p-5">
      <p className="mb-4 font-display text-2xl font-bold">Ind<span className="text-brand">Supply</span> <span className="text-xs">SUPPLIER</span></p>
      <nav aria-label="Supplier" className="grid grid-cols-2 gap-1 lg:flex lg:flex-1 lg:flex-col">{SUPPLIER_NAV.map(([key,label,icon])=><NavLink end={!key} key={key} to={'/supplier'+(key?'/'+key:'')} className={({isActive})=>'flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium '+(isActive?'bg-brand text-navy':'hover:bg-white/10')}><SIcon name={icon} size={18}/>{label}</NavLink>)}</nav>
      <div className="mt-4 border-t border-white/20 pt-3 text-sm"><p>{user.name}</p><button type="button" onClick={signOut} className="mt-2 flex min-h-10 items-center gap-2"><SIcon name="logout" size={18}/>Logout</button></div>
    </aside>
    <main className="min-w-0 p-4 sm:p-6">
      <PageHead title={section[0]?section[1]:'Supplier dashboard'} sub={'Welcome, '+user.name}/>
      {!section[0]?<><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[['My Products','boxes','products'],['Open RFQs','file','quotations'],['Assigned Orders','orders','orders'],['Settlements','wallet','settlements']].map(([label,icon,to])=><StatCard key={to} label={label} icon={icon} value="—" to={'/supplier/'+to}/>)}</div><Card className="mt-6 p-5"><h2 className="font-display text-lg font-semibold">Supplier workspace</h2><p className="mt-2 text-sm text-muted">Login is connected. Supplier-specific management APIs are pending.</p></Card></>:section[0]==='account'?<Card className="space-y-3 p-5"><h2 className="font-semibold">Account information</h2><p>{user.name}</p><p>{user.email||user.username}</p><p className="text-sm">Role: Supplier</p><p className="text-sm">Status: {user.account_status||'Unknown'}</p></Card>:<Card className="p-5"><h2 className="font-semibold">{section[1]}</h2><p className="mt-2 text-sm text-muted">Supplier-specific API not connected yet. No other supplier or admin records are loaded.</p></Card>}
    </main>
  </div>;
}
