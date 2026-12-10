import { Link } from 'react-router-dom';
import { Banknote, Bike, Ellipsis, HandCoins, ImagePlus, IndianRupee, Landmark, Navigation, PackageCheck, Undo2, Wallet } from 'lucide-react';
import { Icon as BaseIcon } from '../components/icons.jsx';
import { Badge, Card } from '../components/ui.jsx';
import { cn, PAYMENT_STATUS } from '../lib/format.js';

const EXTRA = { bike: Bike, wallet: Wallet, rupee: IndianRupee, cash: Banknote, packed: PackageCheck, navigate: Navigation, image: ImagePlus, bank: Landmark, more: Ellipsis, undo: Undo2, coins: HandCoins };
/** The storefront icon set plus the few staff-only icons. */
export function SIcon({ name, size = 20, className }) {
  const C = EXTRA[name];
  return C ? <C size={size} strokeWidth={1.9} aria-hidden="true" className={className} /> : <BaseIcon name={name} size={size} className={className} />;
}

export const isCod = (o) => o.paymentMethod === 'COD';
export const methodLabel = (o) => (isCod(o) ? 'Cash on delivery' : 'Online (Razorpay)');
const PAY_TONE = { PAID: 'green', PENDING: 'amber', REFUNDED: 'gray', FAILED: 'red' };
export const PayChip = ({ order }) => <Badge tone={PAY_TONE[order.paymentStatus] || 'gray'}>{isCod(order) ? 'COD' : 'Online'} · {PAYMENT_STATUS[order.paymentStatus]}</Badge>;

export function StatCard({ label, value, icon, to, highlight, hint }) {
  const body = (
    <Card className={cn('flex h-full items-center gap-4 p-4', highlight && 'border-brand bg-brand-50')}>
      <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', highlight ? 'bg-brand' : 'bg-brand-100')}><SIcon name={icon} size={22} /></span>
      <span className="min-w-0"><span className="block text-sm text-muted">{label}</span><span className="block truncate font-display text-2xl font-bold">{value}</span>{hint && <span className="block truncate text-xs text-muted">{hint}</span>}</span>
    </Card>
  );
  return to ? <Link to={to} className="block rounded-2xl transition-shadow hover:shadow-soft">{body}</Link> : body;
}

export const PageHead = ({ title, sub, right }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>{right}
  </div>
);

export const mapsUrl = (a = {}) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a.line1, a.city, a.state, a.pincode].filter(Boolean).join(' '))}`;
export const fullAddress = (a = {}) => [a.line1, a.city, a.state, a.pincode].filter(Boolean).join(', ');
