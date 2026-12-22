import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, assetUrl } from '../../services/api';
import MenuItemImage from '../../components/shared/MenuItemImage';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

interface Category { id: string; name: string }
interface MenuItem {
  id: string; name: string; description?: string; basePrice: number;
  taxRate: number; isVeg: boolean; isAvailable: boolean; image?: string; preparationTime?: number;
  category: Category; categoryId: string;
}

const EMPTY = { name: '', description: '', categoryId: '', basePrice: '', taxRate: '5', preparationTime: '15', isVeg: true, isAvailable: true };

export default function MenuPage() {
  const qc      = useQueryClient();
  const user    = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'OWNER';
  const canEdit = isAdmin || user?.role === 'MANAGER';

  const [search, setSearch]         = useState('');
  const [filterCat, setFilterCat]   = useState('');
  const [filterAvail, setFilterAvail] = useState('');
  const [modal, setModal]           = useState<'add' | 'edit' | null>(null);
  const [editing, setEditing]       = useState<MenuItem | null>(null);
  const [form, setForm]             = useState({ ...EMPTY });
  const [imageFile, setImageFile]   = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [deleteId, setDeleteId]     = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: async () => (await api.get('/menu/categories')).data.data,
  });

  const { data: items = [], isLoading, isError, error, refetch } = useQuery<MenuItem[]>({
    queryKey: ['menu-items', filterCat, filterAvail],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (filterCat)   p.set('categoryId', filterCat);
      if (filterAvail) p.set('available', filterAvail);
      return (await api.get(`/menu/items?${p}`)).data.data;
    },
  });

  const filtered = items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  const saveMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (imageFile) fd.append('image', imageFile);
      const cfg = { headers: { 'Content-Type': 'multipart/form-data' } };
      return modal === 'edit' && editing
        ? api.put(`/menu/items/${editing.id}`, fd, cfg)
        : api.post('/menu/items', fd, cfg);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      qc.invalidateQueries({ queryKey: ['pos-menu'] });
      toast.success(modal === 'edit' ? 'Item updated successfully' : 'Item added successfully');
      closeModal();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save item');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      api.patch(`/menu/items/${id}/availability`, { isAvailable }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      qc.invalidateQueries({ queryKey: ['pos-menu'] });
      toast.success(variables.isAvailable ? 'Item marked available' : 'Item marked unavailable');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update availability');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/menu/items/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      qc.invalidateQueries({ queryKey: ['pos-menu'] });
      setDeleteId(null);
      toast.success('Item removed from menu');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to remove item');
    },
  });

  function openAdd() { setForm({ ...EMPTY }); setImageFile(null); setImagePreview(''); setEditing(null); setModal('add'); }
  function openEdit(item: MenuItem) {
    setForm({ name: item.name, description: item.description ?? '', categoryId: item.categoryId, basePrice: String(item.basePrice), taxRate: String(item.taxRate), preparationTime: String(item.preparationTime ?? 15), isVeg: item.isVeg, isAvailable: item.isAvailable });
    setImageFile(null); setImagePreview(item.image ? assetUrl(item.image) : ''); setEditing(item); setModal('edit');
  }
  function closeModal() { setModal(null); setEditing(null); setImageFile(null); setImagePreview(''); }
  function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    setImageFile(file); setImagePreview(URL.createObjectURL(file));
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Menu Management</h1>
          <p className="page-subtitle">{filtered.length} items</p>
        </div>
        {canEdit && (
          <button onClick={openAdd} className="btn btn-primary">+ Add Item</button>
        )}
      </div>

      <div className="menu-filters">
        <input type="text" placeholder="🔍  Search items…" value={search} onChange={(e) => setSearch(e.target.value)} className="form-input" />
        <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)} className="form-select">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterAvail} onChange={(e) => setFilterAvail(e.target.value)} className="form-select">
          <option value="">All Status</option>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </select>
      </div>

      {isLoading ? (
        <div className="menu-grid">
          {[...Array(10)].map((_, i) => <div key={i} className="skeleton" style={{ height: 220, borderRadius: 'var(--r-xl)' }} />)}
        </div>
      ) : isError ? (
        <div className="menu-empty">
          <div className="menu-empty-title">Could not load menu items</div>
          <div className="menu-empty-sub">
            {(error as any)?.response?.data?.message ?? 'Check your connection and sign in again, then retry.'}
          </div>
          <button onClick={() => refetch()} className="btn btn-primary" style={{ marginTop: 'var(--sp-3)' }}>Retry</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="menu-empty">
          <div className="menu-empty-icon">🍽</div>
          <div className="menu-empty-title">No items found</div>
          <div className="menu-empty-sub">Try adjusting your filters or add a new item</div>
        </div>
      ) : (
        <div className="menu-grid stagger">
          {filtered.map((item) => (
            <div key={item.id} className={`menu-card${item.isAvailable ? '' : ' unavailable'}`}>
              <div className="menu-card-img">
                <MenuItemImage src={item.image} name={item.name} isVeg={item.isVeg} />
                <div className={`menu-card-veg ${item.isVeg ? 'veg' : 'nonveg'}`}>
                  <div className="menu-card-veg-dot" />
                </div>
                {!item.isAvailable && (
                  <div className="menu-card-oos">
                    <span className="menu-card-oos-label">OUT OF STOCK</span>
                  </div>
                )}
              </div>
              <div className="menu-card-body">
                <div className="menu-card-name">{item.name}</div>
                <div className="menu-card-cat">{item.category.name}</div>
                {item.description && <div className="menu-card-description">{item.description}</div>}
                <div className="menu-card-prep">~{item.preparationTime ?? 15} min</div>
                <div className="menu-card-price">₹{Number(item.basePrice).toFixed(2)}</div>
                {canEdit && (
                  <div className="menu-card-actions">
                    <button
                      onClick={() => toggleMutation.mutate({ id: item.id, isAvailable: !item.isAvailable })}
                      className={`menu-avail-btn ${item.isAvailable ? 'avail' : 'unavail'}`}
                    >
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </button>
                    <button onClick={() => openEdit(item)} className="menu-action-btn edit">✏️</button>
                    {isAdmin && <button onClick={() => setDeleteId(item.id)} className="menu-action-btn delete">🗑️</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{modal === 'add' ? 'Add Menu Item' : 'Edit Menu Item'}</span>
              <button className="modal-close" onClick={closeModal}>✕</button>
            </div>
            <div className="modal-body space-y-4">
              <div className="img-upload" onClick={() => fileRef.current?.click()}>
                {imagePreview
                  ? <img src={imagePreview} alt="preview" />
                  : <div className="img-upload-placeholder"><div className="img-upload-icon">📷</div><div className="img-upload-text">Click to upload image</div></div>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImage} />

              <div className="grid-2">
                <div className="form-group col-span-2">
                  <label className="form-label">Item Name *</label>
                  <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Butter Chicken" className="form-input" />
                </div>
                <div className="form-group col-span-2">
                  <label className="form-label">Description</label>
                  <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description…" rows={2} className="form-textarea" />
                </div>
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="form-select">
                    <option value="">Select category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Price (₹) *</label>
                  <input type="number" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} placeholder="0.00" min="0" step="0.01" className="form-input" />
                </div>
                <div className="form-group">
                  <label className="form-label">Tax Rate (%)</label>
                  <input type="number" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} min="0" max="100" className="form-input" />
                </div>
                <div className="form-group">
                  <label className="form-label">Preparation time (minutes)</label>
                  <input type="number" value={form.preparationTime} onChange={(e) => setForm({ ...form, preparationTime: e.target.value })} min="1" max="240" className="form-input" />
                </div>
                <div className="form-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 'var(--sp-4)', paddingTop: 'var(--sp-3)' }}>
                  <label className="toggle">
                    <input type="checkbox" checked={form.isVeg as boolean} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} />
                    <span className="toggle-track" />
                    <span className="toggle-label">Vegetarian</span>
                  </label>
                  <label className="toggle">
                    <input type="checkbox" checked={form.isAvailable as boolean} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
                    <span className="toggle-track" />
                    <span className="toggle-label">Available</span>
                  </label>
                </div>
              </div>
              {saveMutation.isError && <p className="form-error">Failed to save. Please check all fields.</p>}
            </div>
            <div className="modal-footer">
              <button onClick={closeModal} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
              <button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || !form.name || !form.categoryId || !form.basePrice}
                className="btn btn-primary" style={{ flex: 1 }}
              >
                {saveMutation.isPending ? <span className="spinner" /> : null}
                {saveMutation.isPending ? 'Saving…' : modal === 'add' ? 'Add Item' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteId && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-body" style={{ textAlign: 'center', padding: 'var(--sp-8) var(--sp-6)' }}>
              <div style={{ fontSize: 40, marginBottom: 'var(--sp-3)' }}>🗑️</div>
              <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 'var(--fw-bold)', marginBottom: 'var(--sp-2)' }}>Remove Item?</h3>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: 'var(--sp-5)' }}>This item will be removed from the menu.</p>
              <div className="modal-footer" style={{ border: 'none', padding: 0 }}>
                <button onClick={() => setDeleteId(null)} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
                <button onClick={() => deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending} className="btn btn-danger" style={{ flex: 1 }}>
                  {deleteMutation.isPending ? 'Removing…' : 'Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
