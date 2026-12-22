import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import toast from 'react-hot-toast';

interface Customer { id: string; name: string; phone: string; email?: string; address?: string; loyaltyPoints: number; membershipTier: string; createdAt: string; isActive: boolean; totalOrders?: number; totalSpending?: number }

const TIER_COLORS: Record<string, string> = {
  BRONZE: 'bg-orange-100 text-orange-700',
  SILVER: 'bg-gray-100 text-gray-700',
  GOLD: 'bg-yellow-100 text-yellow-700',
  PLATINUM: 'bg-purple-100 text-purple-700',
};

const EMPTY = { name: '', phone: '', email: '', address: '' };

export default function CustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<'add' | 'edit' | 'history' | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ ...EMPTY });

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search) params.set('search', search);
      return (await api.get(`/customers?${params}`)).data.data;
    },
  });

  const { data: history } = useQuery({
    queryKey: ['customer-history', editing?.id],
    queryFn: async () => (await api.get(`/customers/${editing!.id}`)).data.data,
    enabled: modal === 'history' && !!editing?.id,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (modal === 'edit' && editing) return api.put(`/customers/${editing.id}`, form);
      return api.post('/customers', form);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      toast.success(modal === 'edit' ? 'Customer updated' : 'Customer added');
      closeModal();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save customer');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Customer removed');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to remove customer');
    },
  });

  function openAdd() { setForm({ ...EMPTY }); setEditing(null); setModal('add'); }
  function openEdit(c: Customer) { setForm({ name: c.name, phone: c.phone, email: c.email ?? '', address: c.address ?? '' }); setEditing(c); setModal('edit'); }
  function openHistory(c: Customer) { setEditing(c); setModal('history'); }
  function closeModal() { setModal(null); setEditing(null); }

  const customers: Customer[] = data?.customers ?? [];
  const totalPages: number = data?.totalPages ?? 1;

  return (
    <div className="customer-page space-y-5">
      <div className="customer-page-header flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-500">{data?.total ?? 0} customers</p>
        </div>
        <button onClick={openAdd} className="customer-add-btn flex items-center gap-2 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          + Add Customer
        </button>
      </div>

      <div className="customer-toolbar flex gap-3">
        <input type="text" placeholder="Search by name, phone, email..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="customer-search border border-gray-200 rounded-lg px-3 py-2 text-sm w-72 focus:ring-2 focus:ring-amber-400 focus:border-transparent" />
      </div>

      <div className="customer-panel bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <div className="text-4xl mb-2">👥</div>
            <p>No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="customer-table w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <th className="text-left px-5 py-3">Name</th>
                  <th className="text-left px-5 py-3">Phone</th>
                  <th className="text-left px-5 py-3">Email</th>
                  <th className="text-left px-5 py-3">Tier</th>
                  <th className="text-left px-5 py-3">Points</th>
                  <th className="text-left px-5 py-3">Orders</th>
                  <th className="text-left px-5 py-3">Spend</th>
                  <th className="text-left px-5 py-3">Joined</th>
                  <th className="text-left px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <td className="px-5 py-3 font-medium text-gray-900">{c.name}</td>
                    <td className="px-5 py-3 text-gray-600">{c.phone}</td>
                    <td className="px-5 py-3 text-gray-600">{c.email ?? '—'}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TIER_COLORS[c.membershipTier] ?? 'bg-gray-100 text-gray-600'}`}>{c.membershipTier}</span>
                    </td>
                    <td className="px-5 py-3 font-medium text-amber-600">{c.loyaltyPoints} pts</td>
                    <td className="px-5 py-3">{c.totalOrders ?? 0}</td>
                    <td className="px-5 py-3 font-medium">₹{Number(c.totalSpending ?? 0).toFixed(2)}</td>
                    <td className="px-5 py-3 text-gray-500">{new Date(c.createdAt).toLocaleDateString('en-IN')}</td>
                    <td className="px-5 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openHistory(c)} className="text-xs text-blue-500 hover:text-blue-700 font-medium">History</button>
                        <button onClick={() => openEdit(c)} className="text-xs text-gray-500 hover:text-gray-700">✏️</button>
                        <button
                          onClick={() => { if (window.confirm(`Remove ${c.name}?`)) deleteMutation.mutate(c.id); }}
                          disabled={deleteMutation.isPending}
                          className="text-xs text-red-400 hover:text-red-600 disabled:opacity-50"
                        >🗑️</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100">
            <p className="text-xs text-gray-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Prev</button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1 text-xs border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(modal === 'add' || modal === 'edit') && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">{modal === 'add' ? 'Add Customer' : 'Edit Customer'}</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-5 space-y-4">
              {[{ key: 'name', label: 'Full Name *', placeholder: 'John Doe' }, { key: 'phone', label: 'Phone *', placeholder: '+91 9999999999' }, { key: 'email', label: 'Email', placeholder: 'john@example.com' }, { key: 'address', label: 'Address', placeholder: 'Street, City' }].map(({ key, label, placeholder }) => (
                <div key={key}>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">{label}</label>
                  <input type="text" value={form[key as keyof typeof form]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder={placeholder}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent" />
                </div>
              ))}
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={closeModal} className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !form.name || !form.phone}
                className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white py-2 rounded-lg text-sm font-medium">
                {saveMutation.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {modal === 'history' && editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="font-bold">{editing.name}</h2>
                <p className="text-xs text-gray-500">{editing.phone} · {editing.loyaltyPoints} loyalty points</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-5 overflow-y-auto">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-3">Order History</p>
              {!history?.orders?.length ? (
                <p className="text-sm text-gray-400 text-center py-6">No orders yet</p>
              ) : (
                <div className="space-y-2">
                  {history.orders.map((o: { id: string; orderNumber: string; status: string; totalAmount: number; createdAt: string }) => (
                    <div key={o.id} className="flex justify-between items-center bg-gray-50 rounded-xl p-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{o.orderNumber}</p>
                        <p className="text-xs text-gray-500">{new Date(o.createdAt).toLocaleDateString('en-IN')}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-amber-600">₹{Number(o.totalAmount).toFixed(2)}</p>
                        <p className="text-xs text-gray-500">{o.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
