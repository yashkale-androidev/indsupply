import {useEffect,useState} from 'react';
import {liveAdmin,liveCatalog,productPayload} from '../../api/liveApi.js';
import {Badge,Button,Card,EmptyState,ErrorState,Field,Loading,Modal,ProductImage} from '../../components/ui.jsx';
import {useLoad,useStaff} from '../state.jsx';
import {PageHead,SIcon} from '../ui.jsx';
import {Alert} from '../../pages/LiveAuth.jsx';

const blank={name:'',sku:'',slug:'',category:'',brand:'',supplier:'',unit:'piece',base_price:'',minimum_order_quantity:1,description:'',hsn_code:'',gst_percentage:'',specifications:{},is_quote_required:false,is_active:true};
const MAX_FILE=5*1024*1024;
function validateFiles(files){
  if(!files.length)throw new Error('Choose at least one image.');
  if(files.length>10)throw new Error('Choose up to 10 images.');
  for(const f of files)if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>MAX_FILE)throw new Error('Use JPG, PNG or WebP images up to 5 MB each.');
}
function ProductForm({initial,refs,onSaved,onClose}){
  const [f,setF]=useState({...blank,...(initial||{}),category:initial?.category||refs.categories[0]?.id||''});
  const [specs,setSpecs]=useState(JSON.stringify(f.specifications||{},null,2));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(null);
  const field=(k,l,props={})=><Field name={k} label={l} value={f[k]??''} error={error?.details?.[k]} onChange={e=>setF({...f,[k]:e.target.value})} {...props}/>;
  const select=(k,l,rows,required=false)=><Field as="select" name={k} label={l} value={f[k]??''} required={required} error={error?.details?.[k]} onChange={e=>setF({...f,[k]:e.target.value})}><option value="">{required?'Select '+l.toLowerCase():'None'}</option>{rows.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</Field>;
  const submit=async e=>{
    e.preventDefault();setBusy(true);setError(null);try{
      const parsed=JSON.parse(specs||'{}');if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw new Error('Specifications must be a JSON object.');
      const payload=productPayload({...f,specifications:parsed});
      if(initial?.id){await liveAdmin.updateProduct(initial.id,payload);onSaved(initial.id,false);}
      else{const r=await liveAdmin.createProduct({...f,specifications:parsed});onSaved(r.id||r.product?.id,true);}
    }catch(e){setError(e);}finally{setBusy(false);}
  };
  return <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
    {field('name','Product name',{required:true,className:'sm:col-span-2'})}{field('sku','SKU',{required:true})}{field('slug','Slug (optional)',{placeholder:'Generated from name'})}
    {select('category','Category',refs.categories,true)}{select('brand','Brand',refs.brands)}
    {select('supplier','Supplier',refs.suppliers)}{field('unit','Unit',{required:true})}
    {field('base_price','Base price (₹)',{type:'number',min:0,step:'0.01',required:true})}{field('minimum_order_quantity','Minimum order quantity',{type:'number',min:1,step:1,required:true})}
    <Field name="stock-preview" label="Stock quantity" placeholder="Inventory API pending" disabled/>{field('hsn_code','HSN code')}{field('gst_percentage','GST percentage',{type:'number',min:0,max:100,step:'0.01'})}
    {field('description','Description',{as:'textarea',rows:3,className:'sm:col-span-2'})}
    <Field as="textarea" name="specifications" label="Specifications (JSON)" rows={3} className="sm:col-span-2" value={specs} onChange={e=>setSpecs(e.target.value)} error={error?.details?.specifications}/>
    {['is_quote_required','is_active'].map((k,i)=><label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-navy" checked={!!f[k]} onChange={e=>setF({...f,[k]:e.target.checked})}/>{i?'Active / visible in store':'Quotation required'}</label>)}
    <p className="sm:col-span-2 text-xs text-muted">Save the product first, then upload photos. Stock is managed by a separate inventory module.</p>
    <div className="sm:col-span-2"><Alert error={error}/></div>
    <div className="flex gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>{busy?'Saving…':initial?.id?'Save changes':'Add product'}</Button><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button></div>
  </form>;
}
function ImageRow({image,productId,run,busy}){
  const [alt,setAlt]=useState(image.alt_text||'');
  const [sort,setSort]=useState(image.sort_order??0);
  return <li className="grid gap-3 border-t py-4 sm:grid-cols-[96px_1fr]">
    <img src={image.image_url} alt={image.alt_text||'Product photo'} className="size-24 rounded-lg border object-contain"/>
    <div className="space-y-2"><div className="flex flex-wrap items-center gap-2">{image.is_primary?<Badge tone="green">Primary</Badge>:<Button variant="outline" disabled={busy} onClick={()=>run(()=>liveAdmin.primaryImage(productId,image.id),'Primary image updated')}>Make primary</Button>}
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3 text-sm font-semibold">Replace<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)run(()=>{validateFiles([file]);return liveAdmin.replaceImage(productId,image.id,file);},'Image replaced');}}/></label>
      <Button variant="danger" disabled={busy} onClick={()=>{if(window.confirm('Delete this image?'))run(()=>liveAdmin.deleteImage(productId,image.id),'Image deleted');}}>Delete</Button></div>
      <div className="grid gap-2 sm:grid-cols-[1fr_90px_auto] sm:items-end"><Field name={'alt-'+image.id} label="Alt text" value={alt} onChange={e=>setAlt(e.target.value)}/><Field name={'sort-'+image.id} label="Order" type="number" min={0} value={sort} onChange={e=>setSort(e.target.value)}/><Button variant="outline" disabled={busy} onClick={()=>run(()=>liveAdmin.editImage(productId,image.id,{alt_text:alt,sort_order:Number(sort)}),'Image details saved')}>Save</Button></div>
    </div>
  </li>;
}
function ProductImages({id,onChanged}){
  const {toast}=useStaff();
  const {data,loading,error,reload}=useLoad(()=>liveAdmin.images(id),[id]);
  const [files,setFiles]=useState([]);
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState(null);
  const run=async(fn,message)=>{setBusy(true);setFailure(null);try{await fn();setFiles([]);toast(message,'success');reload();onChanged();}catch(e){setFailure(e);}finally{setBusy(false);}};
  return <div className="space-y-4">
    <p className="text-sm text-muted">Upload up to 10 JPG, PNG or WebP photos. Maximum 5 MB per photo. Images are stored by Django via Cloudinary.</p>
    <form onSubmit={e=>{e.preventDefault();run(()=>{validateFiles(files);return liveAdmin.uploadImages(id,files);},'Photos uploaded');}} className="space-y-3 rounded-lg border p-3">
      <Field name="product-images" type="file" label="Choose product images" accept="image/png,image/jpeg,image/webp" multiple onChange={e=>setFiles(Array.from(e.target.files||[]))} disabled={busy}/>
      <p className="text-xs text-muted">{files.length?files.length+' selected':''}</p><Button type="submit" disabled={busy||!files.length}>{busy?'Working…':'Upload images'}</Button>
    </form>
    <Alert error={failure}/>
    {loading&&!data?<Loading/>:error?<ErrorState error={error} onRetry={reload}/>:<ul>{(data||[]).map(img=><ImageRow key={img.id+':'+img.image_url+':'+img.sort_order} image={img} productId={id} run={run} busy={busy}/>)}</ul>}
  </div>;
}
function QuickPrice({product,onSave}){
  const [value,setValue]=useState(String(product.base_price));
  const [busy,setBusy]=useState(false);
  useEffect(()=>setValue(String(product.base_price)),[product.base_price]);
  const dirty=value!==''&&Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)!==Number(product.base_price);
  const save=async()=>{if(!dirty||busy)return;setBusy(true);try{await onSave(value);}catch{setValue(String(product.base_price));}finally{setBusy(false);}};
  return <div><label className="block text-xs text-muted" htmlFor={'price-'+product.id}>Price (₹)</label><div className="flex items-center gap-1"><input id={'price-'+product.id} aria-label={'Price of '+product.name} className="h-10 w-24 rounded-lg border px-2 text-sm font-semibold" type="number" min="0" step="0.01" value={value} disabled={busy} onChange={e=>setValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')save();}}/>{dirty&&<Button className="min-h-10 px-2" disabled={busy} onClick={save} aria-label={'Save price of '+product.name}><SIcon name="check" size={17}/></Button>}</div></div>;
}
export default function LiveProducts(){
  const {toast}=useStaff();
  const refs=useLoad(async()=>{const [categories,brands,suppliers]=await Promise.all([liveCatalog.categories(true),liveCatalog.brands(true),liveCatalog.suppliers()]);return {categories,brands,suppliers};},[]);
  const {data,loading,error,reload}=useLoad(()=>liveCatalog.products(true),[]);
  const [editing,setEditing]=useState(null);
  const [gallery,setGallery]=useState(null);
  const [q,setQ]=useState('');
  const [cat,setCat]=useState('');
  const [busy,setBusy]=useState(false);
  const list=(data||[]).filter(p=>(!cat||String(p.category)===cat)&&[p.name,p.sku].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase())));
  const patch=async(p,fields,message)=>{try{await liveAdmin.updateProduct(p.id,fields);toast(message,'success');reload();}catch(e){toast(e.message,'error');throw e;}};
  const remove=async p=>{if(!window.confirm('Delete '+p.name+'?'))return;setBusy(true);try{await liveAdmin.deleteProduct(p.id);toast('Product deleted','success');reload();}catch(e){toast(e.message,'error');}finally{setBusy(false);}};
  return <><PageHead title="Products" sub="Manage the live Django catalog." right={<Button disabled={!refs.data} onClick={()=>setEditing({})}><SIcon name="plus" size={18}/>Add product</Button>}/>
    {refs.error&&<ErrorState error={refs.error} onRetry={refs.reload}/>}
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-center">
      <Field name="product-search" aria-label="Search products" placeholder="Search name or SKU" value={q} onChange={e=>setQ(e.target.value)}/>
      <Field as="select" name="category-filter" aria-label="Filter by category" value={cat} onChange={e=>setCat(e.target.value)}><option value="">All categories</option>{(refs.data?.categories||[]).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Field>
      <label title="Inventory API pending" className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" disabled/>Low stock only</label>
    </div>
    {loading&&!data?<Loading/>:error?<ErrorState error={error} onRetry={reload}/>:!list.length?<EmptyState title="No products found" text="Add a product or try another search."/>:<Card className="divide-y">
      {list.map(p=><div key={p.id} className="flex flex-wrap items-center gap-4 p-4">
        <ProductImage product={{name:p.name,imageUrl:p.primary_image_url,category:''}} className="size-16 shrink-0 rounded-lg border"/>
        <div className="min-w-0 flex-1 basis-40"><b className="block">{p.name}</b><p className="text-xs text-muted">{p.sku} · MOQ {p.minimum_order_quantity||1}</p><Badge tone={p.is_active?'green':'gray'}>{p.is_active?'Active':'Inactive'}</Badge></div>
        <QuickPrice product={p} onSave={value=>patch(p,{base_price:value},'Price updated')}/>
        <div><p className="text-xs text-muted">Stock</p><p className="text-sm font-semibold text-muted">—</p><p className="text-xs text-muted">API pending</p></div>
        <Button variant="ghost" onClick={()=>patch(p,{is_active:!p.is_active},p.is_active?'Hidden from store':'Visible in store').catch(()=>{})}>{p.is_active?'Hide':'Show'}</Button>
        <Button variant="outline" onClick={()=>setGallery({id:p.id,name:p.name})}>Images</Button>
        <Button variant="outline" disabled={!refs.data} onClick={()=>setEditing(p)}>Edit</Button>
        <Button variant="danger" disabled={busy} onClick={()=>remove(p)}>Delete</Button>
      </div>)}
    </Card>}
    <Modal open={!!editing} onClose={()=>setEditing(null)} title={editing?.id?'Edit product':'Add product'} wide>{editing&&refs.data&&<ProductForm initial={editing} refs={refs.data} onClose={()=>setEditing(null)} onSaved={(id,created)=>{toast(created?'Product created. Upload images next.':'Product updated','success');setEditing(null);reload();if(created&&id)setGallery({id,name:'New product'});}}/>}</Modal>
    <Modal open={!!gallery} onClose={()=>setGallery(null)} title={gallery?.name+' — images'} wide>{gallery&&<ProductImages key={gallery.id} id={gallery.id} onChanged={reload}/>}</Modal>
  </>;
}
