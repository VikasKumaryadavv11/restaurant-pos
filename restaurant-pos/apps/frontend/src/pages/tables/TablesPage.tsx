import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

interface Floor { id: string; name: string }
interface Table { id: string; number: string; capacity: number; status: string; floor: Floor; orders?: { id: string; orderNumber: string; status: string; totalAmount: number }[] }

/* Map status → CSS class suffix used in tables.css */
const STATUS_CLS: Record<string, string> = {
  AVAILABLE: 'available',
  OCCUPIED:  'occupied',
  RESERVED:  'reserved',
  CLEANING:  'cleaning',
};

const STATUS_ICONS: Record<string, string> = {
  AVAILABLE: '✅', OCCUPIED: '🔴', RESERVED: '📅', CLEANING: '🧹',
};

export default function TablesPage() {
  const user    = useAuthStore((s) => s.user);
  const qc      = useQueryClient();
  const isAdmin = ['SUPER_ADMIN', 'OWNER', 'MANAGER'].includes(user?.role ?? '');

  const [modal, setModal]           = useState<'add' | 'edit' | null>(null);
  const [editing, setEditing]       = useState<Table | null>(null);
  const [form, setForm]             = useState({ floorId: '', number: '', capacity: '4' });
  const [deleteId, setDeleteId]     = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState('');

  const { data: floors = [] } = useQuery<Floor[]>({
    queryKey: ['floors', user?.branchId],
    queryFn: async () => (await api.get(`/tables/floors?branchId=${user?.branchId ?? ''}`)).data.data,
  });

  const { data: tables = [], isLoading } = useQuery<Table[]>({
    queryKey: ['tables', user?.branchId, filterStatus],
    queryFn: async () => {
      const p = new URLSearchParams({ branchId: user?.branchId ?? '' });
      if (filterStatus) p.set('status', filterStatus);
      return (await api.get(`/tables?${p}`)).data.data;
    },
    refetchInterval: 15_000,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { ...form, capacity: Number(form.capacity) };
      if (modal === 'edit' && editing) return api.put(`/tables/${editing.id}`, payload);
      return api.post('/tables', payload);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tables'] });
      toast.success(modal === 'edit' ? 'Table updated' : 'Table added');
      closeModal();
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save table');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tables/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tables'] }),
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update table status');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tables/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tables'] });
      setDeleteId(null);
      toast.success('Table removed');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to remove table');
    },
  });

  function openAdd()  { setForm({ floorId: floors[0]?.id ?? '', number: '', capacity: '4' }); setEditing(null); setModal('add'); }
  function openEdit(t: Table) { setForm({ floorId: t.floor.id, number: t.number, capacity: String(t.capacity) }); setEditing(t); setModal('edit'); }
  function closeModal() { setModal(null); setEditing(null); }

  /* Count per status */
  const counts: Record<string, number> = { AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, CLEANING: 0 };
  tables.forEach((t) => { if (t.status in counts) counts[t.status]++; });

  return (
    <div className="page-section seating-page">

      {/* ── Header ── */}
      <div className="page-header seating-header">
        <div className="page-header-left">
          <h1 className="page-title">Table Management</h1>
          <p className="page-subtitle">{tables.length} tables total</p>
        </div>
        {isAdmin && (
          <div className="page-header-actions">
            <button onClick={openAdd} className="btn btn-primary seating-add-button">+ Add Table</button>
          </div>
        )}
      </div>

      {/* ── Status Summary Cards ── */}
      <div className="tables-summary">
        {Object.entries(counts).map(([status, count]) => (
          <div
            key={status}
            onClick={() => setFilterStatus(filterStatus === status ? '' : status)}
            role="button"
            tabIndex={0}
            aria-pressed={filterStatus === status}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setFilterStatus(filterStatus === status ? '' : status);
              }
            }}
            className={`table-stat-card ${STATUS_CLS[status]}${filterStatus === status ? ' selected' : ''}`}
          >
            <div className="table-stat-icon">{STATUS_ICONS[status]}</div>
            <div className="table-stat-count">{count}</div>
            <div className="table-stat-label">{status}</div>
          </div>
        ))}
      </div>

      {/* ── Table Grid ── */}
      {isLoading ? (
        <div className="tables-grid">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 130, borderRadius: 'var(--r-xl)' }} />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <div className="table-empty">
          <div className="table-empty-icon">🪑</div>
          <div className="table-empty-text">No tables found</div>
          <div className="table-empty-sub">
            {filterStatus ? `No ${filterStatus.toLowerCase()} tables` : 'Add your first table to get started'}
          </div>
        </div>
      ) : (
        <div className="tables-grid">
          {tables.map((table) => (
            <div
              key={table.id}
              className={`table-cell ${STATUS_CLS[table.status] ?? ''}`}
            >
              <div className="table-cell-num">{table.number}</div>
              <div className="table-cell-seats">{table.capacity} seats</div>
              <div className="table-cell-status">{STATUS_ICONS[table.status]} {table.status}</div>
              <div className="table-cell-floor">{table.floor.name}</div>
              {table.orders?.[0] && (
                <div className="table-active-order" title={`Active order ${table.orders[0].orderNumber}`}>
                  {table.orders[0].orderNumber} · ₹{Number(table.orders[0].totalAmount).toFixed(0)}
                </div>
              )}

              {isAdmin && (
                <div className="table-cell-actions">
                  <select
                    value={table.status}
                    onChange={(e) => statusMutation.mutate({ id: table.id, status: e.target.value })}
                    className="table-cell-select"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => openEdit(table)}
                    className="btn btn-ghost btn-icon-sm"
                    title="Edit"
                  >✏️</button>
                  <button
                    onClick={() => setDeleteId(table.id)}
                    className="btn btn-ghost btn-icon-sm"
                    title="Delete"
                    style={{ color: 'var(--danger)' }}
                  >🗑️</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {modal && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-header">
              <span className="modal-title">{modal === 'add' ? 'Add Table' : 'Edit Table'}</span>
              <button className="modal-close" onClick={closeModal}>✕</button>
            </div>
            <div className="modal-body space-y-4">
              <div className="form-group">
                <label className="form-label">Floor</label>
                <select
                  value={form.floorId}
                  onChange={(e) => setForm({ ...form, floorId: e.target.value })}
                  className="form-select"
                >
                  {!floors.length && <option value="">No floors available for this branch</option>}
                  {floors.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                {!floors.length && (
                  <p className="form-hint">Create a floor for this branch before adding a table.</p>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Table Number</label>
                <input
                  type="text"
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: e.target.value })}
                  placeholder="e.g. T01"
                  className="form-input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Capacity (seats)</label>
                <input
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  min="1" max="20"
                  className="form-input"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button onClick={closeModal} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
              <button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || !form.number || !form.floorId}
                className="btn btn-primary"
                style={{ flex: 1 }}
              >
                {saveMutation.isPending ? <span className="spinner" /> : null}
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Confirm ── */}
      {deleteId && (
        <div className="modal-overlay">
          <div className="modal modal-sm">
            <div className="modal-body" style={{ textAlign: 'center', padding: 'var(--sp-8) var(--sp-6)' }}>
              <div style={{ fontSize: 40, marginBottom: 'var(--sp-3)' }}>🗑️</div>
              <h3 className="page-title" style={{ marginBottom: 'var(--sp-2)' }}>Remove Table?</h3>
              <p className="page-subtitle" style={{ marginBottom: 'var(--sp-5)' }}>
                This table will be deactivated.
              </p>
              <div className="modal-footer" style={{ border: 'none', padding: 0 }}>
                <button onClick={() => setDeleteId(null)} className="btn btn-ghost" style={{ flex: 1 }}>Cancel</button>
                <button
                  onClick={() => deleteMutation.mutate(deleteId)}
                  disabled={deleteMutation.isPending}
                  className="btn btn-danger"
                  style={{ flex: 1 }}
                >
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
