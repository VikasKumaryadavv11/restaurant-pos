import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface DashboardData {
  todayRevenue: number; todayBills: number;
  weeklyRevenue: number; weeklyBills: number;
  monthlyRevenue: number; monthlyBills: number;
  todayOrders: number; pendingOrders: number; kitchenOrders: number;
  activeOrders: number; availableTables: number; occupiedTables: number; totalMenuItems: number;
  topItems: { name: string; quantity: number }[];
  recentOrders: { id: string; orderNumber: string; status: string; totalAmount: number; createdAt: string; table?: { number: string } }[];
  weeklyChart: { date: string; revenue: number }[];
  lowStockCount: number;
}

function fmt(n: number) {
  return `₹${n >= 1000 ? (n / 1000).toFixed(1) + 'k' : n.toFixed(0)}`;
}

function MiniChart({ data }: { data: { date: string; revenue: number }[] }) {
  if (!data.length) return null;
  const max = Math.max(...data.map((d) => d.revenue), 1);
  return (
    <>
      <div className="mini-chart">
        {data.map((d, i) => (
          <div key={i} className="mini-chart-bar-wrap">
            <div
              className="mini-chart-bar"
              style={{ height: `${Math.max(4, (d.revenue / max) * 72)}px` }}
              title={`₹${d.revenue.toFixed(0)}`}
            />
            <span className="mini-chart-label">
              {new Date(d.date).toLocaleDateString('en', { weekday: 'short' })}
            </span>
          </div>
        ))}
      </div>
      <div className="mini-chart-values">
        {data.map((d, i) => (
          <span key={i} className="mini-chart-val">
            {d.revenue >= 1000 ? (d.revenue / 1000).toFixed(1) + 'k' : d.revenue.toFixed(0)}
          </span>
        ))}
      </div>
    </>
  );
}

const GRAD_STYLES: React.CSSProperties[] = [
  { background: 'var(--grad-primary)' },
  { background: 'var(--grad-success)' },
  { background: 'var(--grad-purple)' },
  { background: 'var(--grad-teal)' },
];

const STATUS_CLS: Record<string, string> = {
  PENDING: 'status-PENDING', CONFIRMED: 'status-CONFIRMED',
  PREPARING: 'status-PREPARING', READY: 'status-READY',
  SERVED: 'status-SERVED', COMPLETED: 'status-COMPLETED', CANCELLED: 'status-CANCELLED',
};

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ['dashboard', user?.branchId],
    queryFn: async () => (await api.get(`/reports/dashboard?branchId=${user?.branchId ?? ''}`)).data.data,
    refetchInterval: 30_000,
  });

  const stats = [
    { label: "Today's Revenue", value: fmt(data?.todayRevenue ?? 0), sub: `${data?.todayBills ?? 0} bills`, icon: '💰' },
    { label: 'Weekly Revenue',  value: fmt(data?.weeklyRevenue ?? 0), sub: `${data?.weeklyBills ?? 0} bills`, icon: '📅' },
    { label: 'Monthly Revenue', value: fmt(data?.monthlyRevenue ?? 0), sub: `${data?.monthlyBills ?? 0} bills`, icon: '📊' },
    { label: "Today's Orders",  value: String(data?.todayOrders ?? 0), sub: 'total placed', icon: '📋' },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6 stagger">
        <div className="dash-stats-grid">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton skeleton-card" style={{ height: 100 }} />)}
        </div>
        <div className="dash-mid-grid">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton skeleton-card" style={{ height: 80 }} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 stagger">
      {/* Header */}
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        {!!data?.lowStockCount && (
          <div className="low-stock-alert">
            ⚠ {data.lowStockCount} low stock item{data.lowStockCount > 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <div className="dash-stats-grid">
        {stats.map((s, i) => (
          <div key={i} className="stat-card" style={GRAD_STYLES[i]}>
            <div className="stat-card-icon">{s.icon}</div>
            <div className="stat-card-label">{s.label}</div>
            <div className="stat-card-value">{s.value}</div>
            {s.sub && <div className="stat-card-sub">{s.sub}</div>}
          </div>
        ))}
      </div>

      {/* Status Mini Cards */}
      <div className="dash-mid-grid">
        <div className="status-mini-card">
          <div className="status-mini-icon yellow">⏳</div>
          <div>
            <div className="status-mini-value">{data?.pendingOrders ?? 0}</div>
            <div className="status-mini-label">Pending Orders</div>
          </div>
        </div>
        <div className="status-mini-card">
          <div className="status-mini-icon green">🟢</div>
          <div><div className="status-mini-value">{data?.availableTables ?? 0}</div><div className="status-mini-label">Available Tables</div></div>
        </div>
        <div className="status-mini-card">
          <div className="status-mini-icon red">🔴</div>
          <div><div className="status-mini-value">{data?.occupiedTables ?? 0}</div><div className="status-mini-label">Occupied Tables</div></div>
        </div>
        <div className="status-mini-card">
          <div className="status-mini-icon orange">🍽️</div>
          <div><div className="status-mini-value">{data?.totalMenuItems ?? 0}</div><div className="status-mini-label">Menu Items</div></div>
        </div>
        <div className="status-mini-card">
          <div className="status-mini-icon orange">👨‍🍳</div>
          <div>
            <div className="status-mini-value">{data?.kitchenOrders ?? 0}</div>
            <div className="status-mini-label">In Kitchen</div>
          </div>
        </div>
        <div className="status-mini-card">
          <div className="status-mini-icon red">📦</div>
          <div>
            <div className="status-mini-value">{data?.lowStockCount ?? 0}</div>
            <div className="status-mini-label">Low Stock Items</div>
          </div>
        </div>
      </div>

      {/* Chart + Top Items */}
      <div className="dash-bottom-grid">
        <div className="chart-card">
          <div className="chart-card-title">Weekly Sales</div>
          {data?.weeklyChart && <MiniChart data={data.weeklyChart} />}
        </div>

        <div className="chart-card">
          <div className="chart-card-title">Top Selling Today</div>
          {!data?.topItems?.length ? (
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', textAlign: 'center', padding: 'var(--sp-6) 0' }}>No sales yet today</p>
          ) : (
            <div>
              {data.topItems.map((item, i) => (
                <div key={i} className="top-item">
                  <div className={`top-item-rank ${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : ''}`}>{i + 1}</div>
                  <div className="top-item-name">{item.name}</div>
                  <div className="top-item-qty">{item.quantity} sold</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="table-wrap">
        <div className="card-header">
          <span className="card-title">Recent Orders</span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th><th>Table</th><th>Status</th><th>Amount</th><th>Time</th>
              </tr>
            </thead>
            <tbody>
              {!data?.recentOrders?.length ? (
                <tr><td colSpan={5} className="table-empty">No orders yet today</td></tr>
              ) : data.recentOrders.map((o) => (
                <tr key={o.id}>
                  <td className="col-num">{o.orderNumber}</td>
                  <td className="col-muted">{o.table?.number ?? 'Takeaway'}</td>
                  <td><span className={`badge ${STATUS_CLS[o.status] ?? 'badge-gray'}`}>{o.status}</span></td>
                  <td className="col-amount">₹{Number(o.totalAmount).toFixed(2)}</td>
                  <td className="col-muted">{new Date(o.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
