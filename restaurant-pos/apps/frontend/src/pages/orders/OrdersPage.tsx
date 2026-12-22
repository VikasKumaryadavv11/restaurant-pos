import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import PrintModal from '../../components/pos/PrintModal';
import { usePrint } from '../../hooks/usePrint';

interface OrderItem {
  id: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  menuItem: { name: string };
}

interface Order {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  subtotal?: number;
  taxAmount?: number;
  totalAmount: number;
  createdAt: string;
  guestCount: number;
  notes?: string;
  table?: { number: string };
  customer?: { name: string; phone: string };
  user?: { name: string };
  bill?: { status: string; billNumber: string } | null;
  items: OrderItem[];
}

const STATUSES = ['ALL', 'PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED'];
const NEXT: Record<string, string> = {
  PENDING: 'CONFIRMED', CONFIRMED: 'PREPARING', PREPARING: 'READY', READY: 'SERVED', SERVED: 'COMPLETED',
};

export default function OrdersPage() {
  const user = useAuthStore((s) => s.user);
  const qc   = useQueryClient();
  const { buildFromOrder } = usePrint();

  const [activeStatus, setActiveStatus] = useState('ALL');
  const [selected, setSelected]         = useState<Order | null>(null);
  const [page, setPage]                 = useState(1);
  const [printOrder, setPrintOrder]     = useState<Order | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['orders', user?.branchId, activeStatus, page],
    queryFn: async () => {
      const p = new URLSearchParams({ branchId: user?.branchId ?? '', page: String(page), limit: '15' });
      if (activeStatus !== 'ALL') p.set('status', activeStatus);
      return (await api.get(`/orders?${p}`)).data.data;
    },
    refetchInterval: 15_000,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/orders/${id}/status`, { status }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setSelected(null);
      toast.success(`Order marked as ${variables.status}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update order status');
    },
  });

  const orders: Order[]    = data?.orders ?? [];
  const totalPages: number = data?.totalPages ?? 1;

  function openPrint(order: Order) {
    setPrintOrder(order);
    setSelected(null);
  }

  const receiptData = printOrder
    ? buildFromOrder({
        orderNumber:  printOrder.orderNumber,
        orderType:    printOrder.type,
        tableNumber:  printOrder.table?.number,
        customerName: printOrder.customer?.name,
        waiterName:   printOrder.user?.name,
        createdAt:    printOrder.createdAt,
        items: printOrder.items.map((i) => ({
          name:       i.menuItem.name,
          quantity:   i.quantity,
          unitPrice:  Number(i.unitPrice),
          totalPrice: Number(i.totalPrice),
        })),
        subtotal:    printOrder.subtotal,
        taxAmount:   printOrder.taxAmount,
        totalAmount: Number(printOrder.totalAmount),
      })
    : null;

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="page-subtitle">{data?.total ?? 0} total orders</p>
        </div>
      </div>

      {/* ── Status Tabs ── */}
      <div className="orders-status-tabs">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => { setActiveStatus(s); setPage(1); }}
            className={`tab-pill${activeStatus === s ? ' active' : ''}`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* ── Table ── */}
      <div className="table-wrap">
        {isLoading ? (
          <div className="loading-center">
            <span className="spinner spinner-dark" /> Loading orders…
          </div>
        ) : orders.length === 0 ? (
          <div className="table-empty">
            <div className="table-empty-icon">📋</div>
            <div className="table-empty-text">No orders found</div>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order #</th><th>Type</th><th>Table / Customer</th>
                  <th>Items</th><th>Amount</th><th>Status</th><th>Payment</th><th>Time</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="col-num" onClick={() => setSelected(order)}>
                      {order.orderNumber}
                    </td>
                    <td className="col-muted">{order.type}</td>
                    <td className="col-muted">
                      {order.table?.number
                        ? `Table ${order.table.number}`
                        : order.customer?.name ?? '—'}
                    </td>
                    <td className="col-muted">{order.items?.length ?? 0} items</td>
                    <td className="col-amount">₹{Number(order.totalAmount).toFixed(2)}</td>
                    <td>
                      <span className={`badge status-${order.status}`}>{order.status}</span>
                    </td>
                    <td><span className={`badge ${order.bill?.status === 'PAID' ? 'badge-success' : 'badge-gray'}`}>{order.bill?.status ?? 'UNBILLED'}</span></td>
                    <td className="col-muted">
                      {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        {NEXT[order.status] && (
                          <button
                            onClick={() => statusMutation.mutate({ id: order.id, status: NEXT[order.status] })}
                            disabled={statusMutation.isPending}
                            className="btn btn-primary btn-sm"
                          >
                            → {NEXT[order.status]}
                          </button>
                        )}
                        <button
                          onClick={() => openPrint(order)}
                          className="btn btn-ghost btn-sm"
                          title="Print Bill"
                          style={{ padding: '5px 8px' }}
                        >
                          🖨️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <span className="pagination-info">Page {page} of {totalPages}</span>
            <div className="pagination-btns">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="pagination-btn">Prev</button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="pagination-btn">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* ── Order Detail Modal ── */}
      {selected && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <div>
                <div className="modal-title">{selected.orderNumber}</div>
                <span className={`badge status-${selected.status}`} style={{ marginTop: 4 }}>
                  {selected.status}
                </span>
              </div>
              <button className="modal-close" onClick={() => setSelected(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="order-detail-meta">
                <div className="order-detail-meta-item">
                  <div className="order-detail-meta-label">Type</div>
                  <div className="order-detail-meta-value">{selected.type}</div>
                </div>
                <div className="order-detail-meta-item">
                  <div className="order-detail-meta-label">Table</div>
                  <div className="order-detail-meta-value">
                    {selected.table?.number ? `Table ${selected.table.number}` : 'Takeaway'}
                  </div>
                </div>
                <div className="order-detail-meta-item">
                  <div className="order-detail-meta-label">Guests</div>
                  <div className="order-detail-meta-value">{selected.guestCount}</div>
                </div>
                <div className="order-detail-meta-item">
                  <div className="order-detail-meta-label">Time</div>
                  <div className="order-detail-meta-value">
                    {new Date(selected.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
                {selected.customer && (
                  <div className="order-detail-meta-item">
                    <div className="order-detail-meta-label">Customer</div>
                    <div className="order-detail-meta-value">{selected.customer.name}</div>
                  </div>
                )}
              </div>

              {selected.notes && (
                <div className="order-notes" style={{ marginBottom: 'var(--sp-4)' }}>
                  📝 {selected.notes}
                </div>
              )}

              <p style={{
                fontSize: 'var(--text-xs)', fontWeight: 'var(--fw-semibold)',
                color: 'var(--text-muted)', textTransform: 'uppercase',
                letterSpacing: '.06em', marginBottom: 'var(--sp-2)',
              }}>
                Items
              </p>

              <div className="order-items-list">
                {selected.items.map((item) => (
                  <div key={item.id} className="order-item-row">
                    <span className="order-item-name">{item.menuItem.name} × {item.quantity}</span>
                    <span className="order-item-amount">₹{Number(item.totalPrice).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="order-total-row">
                <span>Total</span>
                <span className="order-total-amount">₹{Number(selected.totalAmount).toFixed(2)}</span>
              </div>
            </div>

            <div className="modal-footer">
              <button
                onClick={() => openPrint(selected)}
                className="btn btn-ghost"
                style={{ gap: 6 }}
              >
                🖨️ Print Bill
              </button>

              {NEXT[selected.status] && (
                <button
                  onClick={() => statusMutation.mutate({ id: selected.id, status: NEXT[selected.status] })}
                  disabled={statusMutation.isPending}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                >
                  Mark as {NEXT[selected.status]}
                </button>
              )}

              {!['CANCELLED', 'COMPLETED'].includes(selected.status) && (
                <button
                  onClick={() => statusMutation.mutate({ id: selected.id, status: 'CANCELLED' })}
                  disabled={statusMutation.isPending}
                  className="btn btn-danger"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Print Modal ── */}
      {printOrder && receiptData && (
        <PrintModal
          data={receiptData}
          orderId={printOrder.id}
          billNumber={printOrder.bill?.billNumber}
          onClose={() => setPrintOrder(null)}
        />
      )}
    </div>
  );
}
