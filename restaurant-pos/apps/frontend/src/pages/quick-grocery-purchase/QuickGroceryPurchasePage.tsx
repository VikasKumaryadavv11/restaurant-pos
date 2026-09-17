import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { api } from '../../services/api';

type RawMaterial = { id: string; name: string; unit: 'Kg' | 'Litre' | 'Packet' | 'Piece'; costPerUnit: number; supplier?: { name: string } | null };

export default function QuickGroceryPurchasePage() {
  const [selectedItem, setSelectedItem] = useState<RawMaterial | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const { data: materials = [], isLoading, isError } = useQuery<RawMaterial[]>({
    queryKey: ['inventory-materials'], queryFn: async () => (await api.get('/inventory/materials')).data.data,
  });
  const totalPreview = useMemo(() => materials.reduce((sum, item) => sum + Number(item.costPerUnit), 0), [materials]);
  const totalAmount = Number((selectedItem?.costPerUnit ?? 0) * quantity).toFixed(2);

  const saveQuickPurchase = async () => {
    if (!selectedItem) return;
    const payload = new FormData();
    payload.append('productName', selectedItem.name);
    payload.append('category', 'Inventory');
    payload.append('supplierName', selectedItem.supplier?.name ?? 'Unassigned supplier');
    payload.append('purchaseDate', purchaseDate);
    payload.append('quantity', String(quantity));
    payload.append('unit', selectedItem.unit);
    payload.append('pricePerUnit', String(selectedItem.costPerUnit));
    payload.append('paymentMethod', 'CASH');
    payload.append('notes', 'Quick Grocery Purchase');
    setSaving(true);
    try {
      await api.post('/purchases', payload, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success(`${selectedItem.name} saved to Purchase Register`);
      setSelectedItem(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? 'Unable to save quick purchase');
    } finally { setSaving(false); }
  };

  return <div className="quick-grocery-shell">
    <div className="quick-grocery-hero glass-card"><div><p className="eyebrow">Quick Grocery Purchase</p><h1>Inventory materials</h1><p className="quick-grocery-subcopy">Select an inventory material to add a purchase record using its current cost and supplier.</p></div><div className="quick-grocery-total glass-card-sm"><span>Materials total</span><strong>₹{totalPreview.toFixed(2)}</strong></div></div>
    {isLoading && <div className="glass-card p-6">Loading inventory materials…</div>}
    {isError && <div className="glass-card p-6">Unable to load inventory materials. Please check the backend connection.</div>}
    {!isLoading && !isError && materials.length === 0 && <div className="glass-card p-6">No inventory materials yet. Add them from Inventory first.</div>}
    <div className="quick-grocery-grid">{materials.map((item) => <button key={item.id} className="quick-grocery-card glass-card" onClick={() => { setSelectedItem(item); setQuantity(1); }}><div className="quick-grocery-card-body"><div className="quick-grocery-card-title">{item.name}</div><div className="quick-grocery-card-meta">{item.supplier?.name ?? 'No supplier'} · {item.unit}</div><div className="quick-grocery-card-price">₹{Number(item.costPerUnit).toFixed(2)} / {item.unit}</div></div></button>)}</div>
    {selectedItem && <div className="quick-grocery-modal-backdrop" onClick={() => setSelectedItem(null)}><div className="quick-grocery-modal glass-card" onClick={(event) => event.stopPropagation()}><div className="quick-grocery-modal-body"><div className="quick-grocery-modal-title">{selectedItem.name}</div><div className="quick-grocery-field"><label>Supplier</label><div className="field-input">{selectedItem.supplier?.name ?? 'Unassigned supplier'}</div></div><div className="quick-grocery-field"><label>Quantity</label><input type="number" min="0.001" step="0.001" value={quantity} onChange={(event) => setQuantity(Number(event.target.value) || 1)} className="field-input" /></div><div className="quick-grocery-field"><label>Total Amount</label><div className="field-input total-pill">₹{totalAmount}</div></div><div className="quick-grocery-field"><label>Purchase Date</label><input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} className="field-input" /></div><button className="btn-primary" onClick={saveQuickPurchase} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div></div></div>}
  </div>;
}
