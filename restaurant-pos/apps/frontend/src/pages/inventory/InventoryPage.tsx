import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import toast from 'react-hot-toast';

interface Material { id: string; name: string; unit: string; currentStock: number; minStock: number; costPerUnit: number; supplier?: { name: string } }
interface Supplier { id: string; name: string; phone: string; email?: string }

type Tab = 'materials' | 'suppliers' | 'purchase';

export default function InventoryPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('materials');
  const [modal, setModal] = useState<'material' | 'supplier' | 'adjust' | 'po' | null>(null);
  const [selected, setSelected] = useState<Material | null>(null);
  const [matForm, setMatForm] = useState({ name: '', unit: 'kg', minStock: '0', costPerUnit: '0', supplierId: '' });
  const [supForm, setSupForm] = useState({ name: '', phone: '', email: '', address: '' });
  const [adjForm, setAdjForm] = useState({ type: 'IN', quantity: '', notes: '' });

  const { data: materials = [], isLoading: matLoading } = useQuery<Material[]>({
    queryKey: ['materials'],
    queryFn: async () => (await api.get('/inventory/materials')).data.data,
  });

  const { data: suppliers = [] } = useQuery<Supplier[]>({
    queryKey: ['suppliers'],
    queryFn: async () => (await api.get('/inventory/suppliers')).data.data,
  });

  const { data: lowStock = [] } = useQuery<Material[]>({
    queryKey: ['low-stock'],
    queryFn: async () => (await api.get('/inventory/stock/low')).data.data,
  });

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: async () => (await api.get('/inventory/purchase-orders')).data.data,
    enabled: tab === 'purchase',
  });

  const matMutation = useMutation({
    mutationFn: () => api.post('/inventory/materials', { ...matForm, minStock: Number(matForm.minStock), costPerUnit: Number(matForm.costPerUnit) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['materials'] });
      setModal(null);
      toast.success('Material added');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to add material');
    },
  });

  const supMutation = useMutation({
    mutationFn: () => api.post('/inventory/suppliers', supForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      setModal(null);
      toast.success('Supplier added');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to add supplier');
    },
  });

  const adjMutation = useMutation({
    mutationFn: () => api.post('/inventory/stock/adjust', { rawMaterialId: selected!.id, type: adjForm.type, quantity: Number(adjForm.quantity), notes: adjForm.notes }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['materials'] });
      qc.invalidateQueries({ queryKey: ['low-stock'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setModal(null);
      toast.success('Stock adjusted successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to adjust stock');
    },
  });

  const lowCount = lowStock.length;

  return (
    <div className="inventory-page space-y-5">
      <div className="inventory-page-header flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
          {lowCount > 0 && <p className="text-sm text-red-500 font-medium">⚠️ {lowCount} item{lowCount > 1 ? 's' : ''} below minimum stock</p>}
        </div>
        <div className="inventory-header-actions flex gap-2">
          {tab === 'materials' && <button onClick={() => setModal('material')} className="inventory-add-btn text-white px-4 py-2 rounded-lg text-sm font-medium">+ Add Material</button>}
          {tab === 'suppliers' && <button onClick={() => setModal('supplier')} className="inventory-add-btn text-white px-4 py-2 rounded-lg text-sm font-medium">+ Add Supplier</button>}
        </div>
      </div>

      {/* Tabs */}
      <div className="inventory-tabs flex gap-2 border-b border-gray-200">
        {(['materials', 'suppliers', 'purchase'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`inventory-tab px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${tab === t ? 'active border-amber-500 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'purchase' ? 'Purchase Orders' : t}
          </button>
        ))}
      </div>

      {/* Materials Tab */}
      {tab === 'materials' && (
        <div className="inventory-panel bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          {matLoading ? <div className="p-8 text-center text-gray-400">Loading...</div> : (
            <div className="overflow-x-auto">
              <table className="inventory-table w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                    <th className="text-left px-5 py-3">Material</th>
                    <th className="text-left px-5 py-3">Unit</th>
                    <th className="text-left px-5 py-3">Current Stock</th>
                    <th className="text-left px-5 py-3">Min Stock</th>
                    <th className="text-left px-5 py-3">Cost/Unit</th>
                    <th className="text-left px-5 py-3">Supplier</th>
                    <th className="text-left px-5 py-3">Status</th>
                    <th className="text-left px-5 py-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {materials.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-8 text-gray-400">No materials added yet</td></tr>
                  ) : materials.map((m) => {
                    const isLow = Number(m.currentStock) <= Number(m.minStock);
                    return (
                      <tr key={m.id} className={`border-t border-gray-50 hover:bg-gray-50/50 ${isLow ? 'bg-red-50/30' : ''}`}>
                        <td className="px-5 py-3 font-medium text-gray-900">{m.name}</td>
                        <td className="px-5 py-3 text-gray-600">{m.unit}</td>
                        <td className={`px-5 py-3 font-bold ${isLow ? 'text-red-600' : 'text-gray-900'}`}>{Number(m.currentStock).toFixed(2)}</td>
                        <td className="px-5 py-3 text-gray-600">{Number(m.minStock).toFixed(2)}</td>
                        <td className="px-5 py-3 text-gray-600">₹{Number(m.costPerUnit).toFixed(2)}</td>
                        <td className="px-5 py-3 text-gray-600">{m.supplier?.name ?? '—'}</td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${isLow ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                            {isLow ? '⚠️ Low' : '✅ OK'}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <button onClick={() => { setSelected(m); setAdjForm({ type: 'IN', quantity: '', notes: '' }); setModal('adjust'); }}
                            className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 px-3 py-1 rounded-lg font-medium">
                            Adjust Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Suppliers Tab */}
      {tab === 'suppliers' && (
        <div className="inventory-panel bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="inventory-table w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <th className="text-left px-5 py-3">Name</th>
                  <th className="text-left px-5 py-3">Phone</th>
                  <th className="text-left px-5 py-3">Email</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.length === 0 ? (
                  <tr><td colSpan={3} className="text-center py-8 text-gray-400">No suppliers added yet</td></tr>
                ) : suppliers.map((s) => (
                  <tr key={s.id} className="border-t border-gray-50 hover:bg-gray-50/50">
                    <td className="px-5 py-3 font-medium text-gray-900">{s.name}</td>
                    <td className="px-5 py-3 text-gray-600">{s.phone}</td>
                    <td className="px-5 py-3 text-gray-600">{s.email ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Purchase Orders Tab */}
      {tab === 'purchase' && (
        <div className="inventory-panel bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="inventory-table w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <th className="text-left px-5 py-3">PO Number</th>
                  <th className="text-left px-5 py-3">Supplier</th>
                  <th className="text-left px-5 py-3">Total</th>
                  <th className="text-left px-5 py-3">Status</th>
                  <th className="text-left px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {(purchaseOrders as { id: string; poNumber: string; supplier: { name: string }; totalAmount: number; status: string; createdAt: string }[]).length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-gray-400">No purchase orders yet</td></tr>
                ) : (purchaseOrders as { id: string; poNumber: string; supplier: { name: string }; totalAmount: number; status: string; createdAt: string }[]).map((po) => (
                  <tr key={po.id} className="border-t border-gray-50 hover:bg-gray-50/50">
                    <td className="px-5 py-3 font-medium text-gray-900">{po.poNumber}</td>
                    <td className="px-5 py-3 text-gray-600">{po.supplier.name}</td>
                    <td className="px-5 py-3 font-medium">₹{Number(po.totalAmount).toFixed(2)}</td>
                    <td className="px-5 py-3"><span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">{po.status}</span></td>
                    <td className="px-5 py-3 text-gray-500">{new Date(po.createdAt).toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Material Modal */}
      {modal === 'material' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Add Raw Material</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-5 space-y-3">
              {[{ k: 'name', l: 'Name *', p: 'e.g. Tomatoes' }, { k: 'unit', l: 'Unit', p: 'kg / litre / pcs' }, { k: 'minStock', l: 'Min Stock', p: '0' }, { k: 'costPerUnit', l: 'Cost per Unit (₹)', p: '0' }].map(({ k, l, p }) => (
                <div key={k}>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">{l}</label>
                  <input type="text" value={matForm[k as keyof typeof matForm]} onChange={(e) => setMatForm({ ...matForm, [k]: e.target.value })} placeholder={p}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                </div>
              ))}
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Supplier</label>
                <select value={matForm.supplierId} onChange={(e) => setMatForm({ ...matForm, supplierId: e.target.value })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                  <option value="">None</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={() => matMutation.mutate()} disabled={matMutation.isPending || !matForm.name} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white py-2 rounded-lg text-sm font-medium">
                {matMutation.isPending ? 'Saving...' : 'Add Material'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {modal === 'supplier' && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="font-bold">Add Supplier</h2>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-5 space-y-3">
              {[{ k: 'name', l: 'Name *', p: 'Supplier name' }, { k: 'phone', l: 'Phone *', p: '+91 9999999999' }, { k: 'email', l: 'Email', p: 'supplier@email.com' }, { k: 'address', l: 'Address', p: 'Street, City' }].map(({ k, l, p }) => (
                <div key={k}>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">{l}</label>
                  <input type="text" value={supForm[k as keyof typeof supForm]} onChange={(e) => setSupForm({ ...supForm, [k]: e.target.value })} placeholder={p}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                </div>
              ))}
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={() => supMutation.mutate()} disabled={supMutation.isPending || !supForm.name || !supForm.phone} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white py-2 rounded-lg text-sm font-medium">
                {supMutation.isPending ? 'Saving...' : 'Add Supplier'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {modal === 'adjust' && selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b">
              <div>
                <h2 className="font-bold">Adjust Stock</h2>
                <p className="text-xs text-gray-500">{selected.name} · Current: {Number(selected.currentStock).toFixed(2)} {selected.unit}</p>
              </div>
              <button onClick={() => setModal(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Type</label>
                <select value={adjForm.type} onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                  {['IN', 'OUT', 'WASTAGE', 'ADJUSTMENT'].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Quantity ({selected.unit})</label>
                <input type="number" value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })} min="0" step="0.01" placeholder="0.00"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">Notes</label>
                <input type="text" value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} placeholder="Optional notes"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t">
              <button onClick={() => setModal(null)} className="flex-1 border border-gray-200 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
              <button onClick={() => adjMutation.mutate()} disabled={adjMutation.isPending || !adjForm.quantity} className="flex-1 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white py-2 rounded-lg text-sm font-medium">
                {adjMutation.isPending ? 'Saving...' : 'Adjust'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
