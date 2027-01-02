import {useState} from 'react';
import {liveAdmin,liveCatalog} from '../../api/liveApi.js';
import {Button,Card,ErrorState,Field,Loading,Modal,EmptyState} from '../../components/ui.jsx';
import {useLoad,useStaff} from '../state.jsx';
import {PageHead,SIcon} from '../ui.jsx';
import {Alert} from '../../pages/LiveAuth.jsx';

const slugify=s=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function Editor({kind,row,onDone,onClose}){
  const [f,setF]=useState({name:'',slug:'',description:'',is_active:true,...row});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const brand=kind==='brand';
  const save=async e=>{e.preventDefault();setBusy(true);setError(null);try{
    const payload={name:f.name.trim(),slug:String(f.slug||'').trim()||slugify(f.name),description:f.description||'',is_active:f.is_active!==false};
    if(!brand&&row?.id)payload.parent=row.parent??null;
    if(row?.id)await (brand?liveAdmin.updateBrand(row.id,payload):liveAdmin.updateCategory(row.id,payload));else await (brand?liveAdmin.createBrand(payload):liveAdmin.createCategory(payload));
    onDone();
  }catch(e){setError(e);}finally{setBusy(false);}};
  return <form onSubmit={save} className="space-y-4">{['name','slug','description'].map(k=><Field key={k} name={k} label={k[0].toUpperCase()+k.slice(1)} required={k==='name'} value={f[k]||''} error={error?.details?.[k]} onChange={e=>setF({...f,[k]:e.target.value})}/>)}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active!==false} onChange={e=>setF({...f,is_active:e.target.checked})}/>Active</label><Alert error={error}/><div className="flex gap-3"><Button type="submit" disabled={busy}>{busy?'Saving…':'Save'}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div></form>;
}
export default function LiveCatalogEditor({kind}){
  const brand=kind==='brand';
  const {toast}=useStaff();
  const {data,loading,error,reload}=useLoad(()=>brand?liveCatalog.brands(true):liveCatalog.categories(true),[kind]);
  const [editing,setEditing]=useState(null);
  const [busy,setBusy]=useState(false);
  const run=async(fn,msg)=>{setBusy(true);try{await fn();toast(msg,'success');reload();}catch(e){toast(e.message,'error');}finally{setBusy(false);}};
  const upload=(row,file)=>{if(!file)return;run(()=>{if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024)throw new Error('Choose a JPG, PNG or WebP image under 5 MB.');return brand?liveAdmin.brandLogo(row.id,file):liveAdmin.categoryImage(row.id,file);},'Image uploaded');};
  return <><PageHead title={brand?'Brands':'Categories'} right={<Button onClick={()=>setEditing({})}><SIcon name="plus" size={18}/>Add {kind}</Button>}/>
    {loading&&!data?<Loading/>:error?<ErrorState error={error} onRetry={reload}/>:!data?.length?<EmptyState title={'No '+(brand?'brands':'categories')+' yet'}/>:<Card className="divide-y">{data.map(row=>{const url=brand?row.logo_url:row.image_url;return <div key={row.id} className="flex flex-wrap items-center gap-3 p-4">{url?<img src={url} alt={row.name} className="size-14 rounded-lg border object-contain"/>:<span className="grid size-14 place-items-center rounded-lg bg-brand-50"><SIcon name="image"/></span>}<div className="min-w-0 flex-1"><b>{row.name}</b><p className="text-xs text-muted">{row.slug}</p></div>
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm font-semibold">{url?'Replace image':'Upload image'}<input aria-label={'Upload image for '+row.name} type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{upload(row,e.target.files[0]);e.target.value='';}}/></label>
      {url&&<Button variant="outline" disabled={busy} onClick={()=>run(()=>brand?liveAdmin.deleteBrandLogo(row.id):liveAdmin.deleteCategoryImage(row.id),'Image removed')}>Remove image</Button>}
      <Button variant="outline" onClick={()=>setEditing(row)}>Edit</Button><Button variant="danger" disabled={busy} onClick={()=>{if(window.confirm('Delete '+row.name+'?'))run(()=>brand?liveAdmin.deleteBrand(row.id):liveAdmin.deleteCategory(row.id),'Deleted');}}>Delete</Button></div>;})}</Card>}
    <Modal open={!!editing} title={editing?.id?'Edit '+kind:'Add '+kind} onClose={()=>setEditing(null)}>{editing&&<Editor kind={kind} row={editing} onClose={()=>setEditing(null)} onDone={()=>{setEditing(null);reload();toast('Saved','success');}}/>}</Modal>
  </>;
}
