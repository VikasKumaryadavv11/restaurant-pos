import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api } from '../../services/api';

type PurchaseUnit = 'Kg' | 'Litre' | 'Packet' | 'Piece';
type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'WALLET' | 'SPLIT';

type PurchaseRegisterItem = {
  id: string;
  productName: string;
  category: string;
  supplierName: string;
  purchaseDate: string;
  quantity: number;
  unit: PurchaseUnit;
  pricePerUnit: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  productImage?: string;
  billImage?: string;
};

type PurchaseSummary = {
  todayPurchaseCost: number;
  weeklyPurchaseCost: number;
  monthlyPurchaseCost: number;
  totalPurchases: number;
  categoryWiseExpense: Array<{ category: string; total: number }>;
};

type PurchaseFormState = {
  productName: string;
  category: string;
  supplierName: string;
  purchaseDate: string;
  quantity: string;
  unit: PurchaseUnit;
  pricePerUnit: string;
  paymentMethod: PaymentMethod;
  notes: string;
  productImage: File | null;
  billImage: File | null;
};

const emptyForm: PurchaseFormState = {
  productName: '',
  category: '',
  supplierName: '',
  purchaseDate: new Date().toISOString().slice(0, 10),
  quantity: '1',
  unit: 'Kg',
  pricePerUnit: '0',
  paymentMethod: 'CASH',
  notes: '',
  productImage: null,
  billImage: null,
};

const units: PurchaseUnit[] = ['Kg', 'Litre', 'Packet', 'Piece'];
const paymentOptions: PaymentMethod[] = ['CASH', 'CARD', 'UPI', 'WALLET', 'SPLIT'];

export default function PurchaseRegisterPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSupplier, setSelectedSupplier] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PurchaseFormState>(emptyForm);

  const { data: purchases = [], isLoading: listLoading } = useQuery<PurchaseRegisterItem[]>({
    queryKey: ['purchase-register', { search, category: selectedCategory, supplierName: selectedSupplier, startDate, endDate }],
    queryFn: async () => (await api.get('/purchases', {
      params: {
        search: search || undefined,
        category: selectedCategory === 'all' ? undefined : selectedCategory,
        supplierName: selectedSupplier === 'all' ? undefined : selectedSupplier,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      },
    })).data.data,
  });

  const { data: summary = { todayPurchaseCost: 0, weeklyPurchaseCost: 0, monthlyPurchaseCost: 0, totalPurchases: 0, categoryWiseExpense: [] } as PurchaseSummary } = useQuery<PurchaseSummary>({
    queryKey: ['purchase-register-summary'],
    queryFn: async () => (await api.get('/purchases/summary')).data.data,
  });

  const mutation = useMutation({
    mutationFn: async (payload: FormData) => {
      if (editingId) {
        return api.put(`/purchases/${editingId}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      return api.post('/purchases', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-register'] });
      qc.invalidateQueries({ queryKey: ['purchase-register-summary'] });
      setModalOpen(false);
      setEditingId(null);
      setDraft(emptyForm);
      toast.success('Purchase saved successfully');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Unable to save purchase');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/purchases/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchase-register'] });
      qc.invalidateQueries({ queryKey: ['purchase-register-summary'] });
      toast.success('Purchase deleted');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Unable to delete purchase');
    },
  });

  const categories = useMemo(() => Array.from(new Set(purchases.map((item) => item.category))).filter(Boolean), [purchases]);
  const suppliers = useMemo(() => Array.from(new Set(purchases.map((item) => item.supplierName))).filter(Boolean), [purchases]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || [item.productName, item.supplierName, item.category, item.notes ?? ''].join(' ').toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSupplier = selectedSupplier === 'all' || item.supplierName === selectedSupplier;
      return matchesSearch && matchesCategory && matchesSupplier;
    });
  }, [purchases, search, selectedCategory, selectedSupplier]);

  const totalPurchaseCost = filteredPurchases.reduce((sum, item) => sum + Number(item.totalAmount), 0);
  const totalQuantity = filteredPurchases.reduce((sum, item) => sum + Number(item.quantity), 0);
  const draftTotal = Number(draft.quantity || 0) * Number(draft.pricePerUnit || 0);

  const openCreate = () => {
    setDraft(emptyForm);
    setEditingId(null);
    setModalOpen(true);
  };

  const startEdit = (item: PurchaseRegisterItem) => {
    setDraft({
      productName: item.productName,
      category: item.category,
      supplierName: item.supplierName,
      purchaseDate: item.purchaseDate.slice(0, 10),
      quantity: String(item.quantity),
      unit: item.unit,
      pricePerUnit: String(item.pricePerUnit),
      paymentMethod: item.paymentMethod,
      notes: item.notes ?? '',
      productImage: null,
      billImage: null,
    });
    setEditingId(item.id);
    setModalOpen(true);
  };

  const submit = () => {
    const payload = new FormData();
    payload.append('productName', draft.productName);
    payload.append('category', draft.category);
    payload.append('supplierName', draft.supplierName);
    payload.append('purchaseDate', draft.purchaseDate);
    payload.append('quantity', String(Number(draft.quantity)));
    payload.append('unit', draft.unit);
    payload.append('pricePerUnit', String(Number(draft.pricePerUnit)));
    payload.append('paymentMethod', draft.paymentMethod);
    payload.append('notes', draft.notes);
    if (draft.productImage) payload.append('productImage', draft.productImage);
    if (draft.billImage) payload.append('billImage', draft.billImage);
    mutation.mutate(payload);
  };

  const onDelete = (id: string) => {
    if (window.confirm('Delete this purchase record?')) deleteMutation.mutate(id);
  };

  const handleDownloadReport = () => {
    const rows = filteredPurchases.map((item) => [item.productName, item.category, item.supplierName, item.purchaseDate, item.totalAmount].join(','));
    const blob = new Blob(['Product Name,Category,Supplier,Date,Total\n', ...rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'purchase-register-report.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="purchase-register-shell">
      <div className="purchase-hero glass-card">
        <div>
          <p className="eyebrow">Premium Procurement Control</p>
          <h1>Purchase Register</h1>
          <p className="subcopy">Track grocery and kitchen purchases, costs, suppliers, and procurement reports in one elegant workspace.</p>
        </div>
        <button className="btn-primary" onClick={openCreate}>+ Add Purchase</button>
      </div>

      <div className="stats-grid">
        <div className="stat-card glass-card">
          <span>Today’s Purchase Cost</span>
          <strong>₹{summary.todayPurchaseCost.toFixed(2)}</strong>
        </div>
        <div className="stat-card glass-card">
          <span>Weekly Purchase Cost</span>
          <strong>₹{summary.weeklyPurchaseCost.toFixed(2)}</strong>
        </div>
        <div className="stat-card glass-card">
          <span>Monthly Purchase Cost</span>
          <strong>₹{summary.monthlyPurchaseCost.toFixed(2)}</strong>
        </div>
        <div className="stat-card glass-card">
          <span>Total Purchases</span>
          <strong>{summary.totalPurchases}</strong>
        </div>
      </div>

      <div className="report-panels">
        <div className="glass-card panel-card">
          <div className="panel-head">
            <h3>Category-wise Expense</h3>
          </div>
          <div className="chip-stack">
            {summary.categoryWiseExpense.length === 0 ? <p className="muted">No category data yet.</p> : summary.categoryWiseExpense.map((entry) => (
              <div key={entry.category} className="expense-chip">
                <span>{entry.category}</span>
                <b>₹{entry.total.toFixed(2)}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card panel-card">
          <div className="panel-head">
            <h3>Controls</h3>
            <div className="inline-actions">
              <button className="btn-secondary" onClick={handleDownloadReport}>Export CSV</button>
              <button className="btn-secondary" onClick={() => window.print()}>Print</button>
            </div>
          </div>

          <div className="filters-grid">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, supplier or notes" className="field-input" />
            <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="field-input">
              <option value="all">All Categories</option>
              {categories.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
            <select value={selectedSupplier} onChange={(e) => setSelectedSupplier(e.target.value)} className="field-input">
              <option value="all">All Suppliers</option>
              {suppliers.map((supplier) => <option key={supplier} value={supplier}>{supplier}</option>)}
            </select>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="field-input" />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="field-input" />
            <div className="total-badge">Visible Total: ₹{totalPurchaseCost.toFixed(2)}</div>
          </div>
        </div>
      </div>

      <div className="glass-card table-card">
        <div className="purchase-table-summary">
          <div className="summary-pill">
            <span>Items</span>
            <strong>{filteredPurchases.length}</strong>
          </div>
          <div className="summary-pill">
            <span>Qty</span>
            <strong>{totalQuantity.toFixed(2)}</strong>
          </div>
          <div className="summary-pill">
            <span>Visible Total</span>
            <strong>₹{totalPurchaseCost.toFixed(2)}</strong>
          </div>
        </div>

        {listLoading ? (
          <div className="skeleton-stack">
            <div className="skeleton-row" />
            <div className="skeleton-row" />
            <div className="skeleton-row" />
          </div>
        ) : filteredPurchases.length === 0 ? (
          <div className="empty-state">
            <div className="empty-illustration">🛒</div>
            <h3>No purchases added yet</h3>
            <p>Your procurement register will appear here with reports, totals, and supplier insights.</p>
            <button className="btn-primary" onClick={openCreate}>Create First Purchase</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Supplier</th>
                  <th>Date</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPurchases.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="product-cell">
                        {item.productImage ? <img src={item.productImage} alt={item.productName} className="thumb" /> : <div className="thumb placeholder">🧾</div>}
                        <div>
                          <strong>{item.productName}</strong>
                          <span>{item.unit} • ₹{Number(item.pricePerUnit).toFixed(2)}</span>
                        </div>
                      </div>
                    </td>
                    <td>{item.category}</td>
                    <td>{item.supplierName}</td>
                    <td>{new Date(item.purchaseDate).toLocaleDateString('en-IN')}</td>
                    <td>{Number(item.quantity)} {item.unit}</td>
                    <td>₹{Number(item.totalAmount).toFixed(2)}</td>
                    <td>{item.paymentMethod}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn-ghost" onClick={() => startEdit(item)}>Edit</button>
                        <button className="btn-delete" onClick={() => onDelete(item.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card glass-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h3>{editingId ? 'Edit Purchase' : 'Add Purchase'}</h3>
              <button className="close-btn" onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <div className="modal-grid">
              <label className="field-group">
                <span>Product Name</span>
                <input className="field-input" value={draft.productName} onChange={(e) => setDraft({ ...draft, productName: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Category</span>
                <input className="field-input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Supplier Name</span>
                <input className="field-input" value={draft.supplierName} onChange={(e) => setDraft({ ...draft, supplierName: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Purchase Date</span>
                <input type="date" className="field-input" value={draft.purchaseDate} onChange={(e) => setDraft({ ...draft, purchaseDate: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Quantity</span>
                <input type="number" min="0" className="field-input" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Unit</span>
                <select className="field-input" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value as PurchaseUnit })}>
                  {units.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                </select>
              </label>
              <label className="field-group">
                <span>Price Per Unit</span>
                <input type="number" min="0" step="0.01" className="field-input" value={draft.pricePerUnit} onChange={(e) => setDraft({ ...draft, pricePerUnit: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Payment Method</span>
                <select className="field-input" value={draft.paymentMethod} onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value as PaymentMethod })}>
                  {paymentOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              <label className="field-group full-span">
                <span>Notes</span>
                <textarea className="field-input" rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
              </label>
              <label className="field-group">
                <span>Product Image</span>
                <input type="file" accept="image/*" className="field-input" onChange={(e) => setDraft({ ...draft, productImage: e.target.files?.[0] ?? null })} />
              </label>
              <label className="field-group">
                <span>Bill / Invoice Image</span>
                <input type="file" accept="image/*" className="field-input" onChange={(e) => setDraft({ ...draft, billImage: e.target.files?.[0] ?? null })} />
              </label>
            </div>

            <div className="modal-summary">
              <span>Total Amount</span>
              <strong>₹{draftTotal.toFixed(2)}</strong>
            </div>

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn-primary" onClick={submit} disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : 'Save Purchase'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
