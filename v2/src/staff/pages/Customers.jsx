import { useState } from 'react';
import { adminApi } from '../../api/services.js';
import { Card, EmptyState, ErrorState, Field, Loading } from '../../components/ui.jsx';
import { useLoad } from '../state.jsx';
import { PageHead } from '../ui.jsx';

export default function Customers() {
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useLoad(() => adminApi.customers(), []);
  if (!data) return loading ? <Loading /> : <ErrorState error={error} onRetry={reload} />;
  const t = q.trim().toLowerCase();
  const list = data.filter((c) => !t || [c.name, c.company, c.mobile, c.email].some((f) => f?.toLowerCase().includes(t)));
  return (
    <>
      <PageHead title="Customers" sub={`${data.length} registered`} />
      <Field name="q" aria-label="Search customers" placeholder="Search name, company, mobile or email" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-md" />
      {list.length === 0 ? <EmptyState title="No customers found" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b bg-brand-50 text-xs text-muted"><tr>{['Name', 'Company', 'Mobile', 'Email', 'Orders'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody className="divide-y">{list.map((c) => <tr key={c.id}><td className="px-4 py-3 font-medium">{c.name}</td><td className="px-4 py-3">{c.company || '—'}</td><td className="px-4 py-3"><a className="underline" href={`tel:${c.mobile}`}>{c.mobile}</a></td><td className="px-4 py-3">{c.email || '—'}</td><td className="px-4 py-3">{c.orderCount}</td></tr>)}</tbody>
          </table>
        </Card>
      )}
    </>
  );
}
