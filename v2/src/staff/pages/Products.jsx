import { useEffect, useRef, useState } from 'react';
import { adminApi, categoryApi } from '../../api/services.js';
import { ART_KEYS } from '../../components/art.jsx';
import { Badge, Button, Card, EmptyState, ErrorState, Field, Loading, Modal, ProductImage } from '../../components/ui.jsx';
import { cn } from '../../lib/format.js';
import { staffApi } from '../api.js';
import { shrinkImage } from '../image.js';
import { useLoad, useStaff } from '../state.jsx';
import { PageHead, SIcon } from '../ui.jsx';

const BLANK = { name: '', sku: '', brand: '', category: '', unit: 'piece', price: '', stock: 0, description: '', imageUrl: '', active: true };
const LOW = 100;

/** Photo picker: resizes in the browser, then uploads. With Firebase this becomes an upload to Firebase Storage. */
function ImageUpload({ product, value, onChange }) {
  const { toast } = useStaff();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { toast('Choose a PNG, JPG or WebP photo.', 'error'); return; }
    setBusy(true);
    try { onChange((await staffApi.uploadImage(await shrinkImage(file))).url); } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  return (
    <div className="sm:col-span-2">
      <span className="mb-1.5 block text-sm font-medium">Product photo</span>
      <div className="flex items-center gap-4">
        <ProductImage product={{ ...product, imageUrl: value }} className="size-24 shrink-0 rounded-xl border" />
        <div className="space-y-2">
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Choose product photo" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="min-h-10" disabled={busy} onClick={() => input.current?.click()}><SIcon name="image" size={17} />{busy ? 'Uploading…' : value ? 'Change photo' : 'Upload photo'}</Button>
            {value && <Button variant="ghost" className="min-h-10" onClick={() => onChange('')}>Remove</Button>}
          </div>
          <p className="text-xs text-muted">Without a photo, an illustration of the category is shown.</p>
        </div>
      </div>
    </div>
  );
}

function ProductForm({ initial, categories, onSaved, onClose }) {
  const { toast } = useStaff();
  const [f, setF] = useState({ ...BLANK, category: categories[0]?.slug || '', ...initial });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const bind = (name, label, extra) => <Field name={name} label={label} value={f[name] ?? ''} error={errors[name]} onChange={(e) => setF({ ...f, [name]: e.target.value })} {...extra} />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({});
    try { initial?.id ? await adminApi.updateProduct(initial.id, f) : await adminApi.createProduct(f); toast(initial?.id ? 'Product updated' : 'Product added', 'success'); onSaved(); }
    catch (err) { setErrors(err.details || {}); toast(err.message, 'error'); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <ImageUpload product={f} value={f.imageUrl} onChange={(imageUrl) => setF({ ...f, imageUrl })} />
      {bind('name', 'Product name', { className: 'sm:col-span-2' })}
      {bind('sku', 'Item code (SKU)')}{bind('brand', 'Brand')}
      <Field as="select" name="category" label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Field>
      {bind('unit', 'Unit (piece, kg, box…)')}
      {bind('price', 'Price (₹, excl. GST)', { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' })}
      {bind('stock', 'Stock quantity', { type: 'number', min: 0, inputMode: 'numeric' })}
      <Field as="select" name="art" label="Illustration (used when no photo)" value={f.art || ''} onChange={(e) => setF({ ...f, art: e.target.value })}><option value="">Match category</option>{ART_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}</Field>
      {bind('description', 'Description', { as: 'textarea', rows: 3, className: 'sm:col-span-2' })}
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-5 accent-navy" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Show in the store</label>
      <div className="flex gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}

/** Type a new number, press Enter or the tick. Used for fast price and stock updates straight from the list. */
function InlineNumber({ value, onSave, label, prefix, step = 1 }) {
  const [v, setV] = useState(String(value));
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(String(value)), [value]);
  const dirty = v !== '' && Number(v) !== Number(value) && Number(v) >= 0;
  const save = async () => { if (!dirty) return; setBusy(true); try { await onSave(Number(v)); } catch { setV(String(value)); } setBusy(false); };
  return (
    <div className="flex items-center gap-1">
      {prefix && <span className="text-sm text-muted">{prefix}</span>}
      <input aria-label={label} type="number" min="0" step={step} inputMode="decimal" value={v} disabled={busy} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()}
        className={cn('h-10 w-24 rounded-lg border bg-white px-2 text-sm font-semibold focus:border-navy focus:outline-none focus:ring-2 focus:ring-brand/40', dirty ? 'border-brand' : 'border-edge')} />
      {dirty && <button type="button" aria-label={`Save ${label}`} onClick={save} className="grid size-10 place-items-center rounded-lg bg-brand text-navy hover:bg-brand-dark"><SIcon name="check" size={18} /></button>}
    </div>
  );
}

export default function Products() {
  const { toast } = useStaff();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [low, setLow] = useState(false);
  const [editing, setEditing] = useState(null);
  const cats = useLoad(() => categoryApi.list(), []);
  const { data, loading, error, reload } = useLoad(() => adminApi.products({ q }), [q]);

  const patch = (p, change, ok) => async () => { try { await adminApi.updateProduct(p.id, { ...p, ...change }); toast(ok, 'success'); reload(); } catch (e) { toast(e.message, 'error'); throw e; } };
  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Old orders keep their copy of it. To only hide it from the store, turn it off instead.`)) return;
    try { await adminApi.deleteProduct(p.id); toast('Product deleted', 'success'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const list = (data || []).filter((p) => (!cat || p.category === cat) && (!low || p.stock <= LOW));

  return (
    <>
      <PageHead title="Products" sub="Change a price or stock straight from the list. Customers see it immediately." right={<Button disabled={!cats.data} onClick={() => setEditing({})}><SIcon name="plus" size={18} />Add product</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto] sm:items-center">
        <Field name="q" aria-label="Search products" placeholder="Search by name or item code" value={q} onChange={(e) => setQ(e.target.value)} />
        <Field as="select" name="cat" aria-label="Category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Field>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-navy" checked={low} onChange={(e) => setLow(e.target.checked)} />Low stock only</label>
      </div>
      {!data ? (loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />) : list.length === 0 ? <EmptyState title="No products found" text="Try a different search or filter." /> : (
        <Card className="divide-y">
          {list.map((p) => (
            <div key={p.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-3 p-3 sm:p-4', !p.active && 'bg-slate-50')}>
              <ProductImage product={p} className="size-14 shrink-0 rounded-lg border" />
              <div className="min-w-0 flex-1 basis-48">
                <b className="block text-sm font-semibold leading-snug">{p.name}</b>
                <span className="text-xs text-muted">{p.sku} · {p.categoryName}</span>
                <span className="mt-1 flex flex-wrap gap-1.5">{!p.active && <Badge tone="gray">Hidden from store</Badge>}{p.stock <= 0 ? <Badge tone="red">Out of stock</Badge> : p.stock <= LOW ? <Badge tone="amber">Low stock</Badge> : null}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs text-muted">Price<InlineNumber label={`Price of ${p.name}`} prefix="₹" step="0.01" value={p.price} onSave={(n) => patch(p, { price: n }, 'Price updated')()} /></label>
                <label className="text-xs text-muted">Stock<InlineNumber label={`Stock of ${p.name}`} value={p.stock} onSave={(n) => patch(p, { stock: n }, 'Stock updated')()} /></label>
              </div>
              <div className="ml-auto flex items-center gap-1">
                <button type="button" onClick={() => patch(p, { active: !p.active }, p.active ? 'Hidden from the store' : 'Visible in the store')().catch(() => {})} aria-label={`${p.active ? 'Hide' : 'Show'} ${p.name}`} className="min-h-10 rounded-lg px-3 text-xs font-semibold hover:bg-brand-100">{p.active ? 'Hide' : 'Show'}</button>
                <button type="button" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)} className="grid size-10 place-items-center rounded-lg hover:bg-brand-100"><SIcon name="edit" size={18} /></button>
                <button type="button" aria-label={`Delete ${p.name}`} onClick={() => remove(p)} className="grid size-10 place-items-center rounded-lg text-red-800 hover:bg-red-50"><SIcon name="trash" size={18} /></button>
              </div>
            </div>))}
        </Card>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit product' : 'Add product'} wide>
        {editing && cats.data && <ProductForm initial={editing} categories={cats.data} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
    </>
  );
}
