import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

interface KOTItem { id: string; quantity: number; kotStatus: string; notes?: string; menuItem: { name: string } }
interface KOT { id: string; kotNumber: string; status: string; createdAt: string; order: { id: string; orderNumber: string; type: string; table?: { number: string }; items: KOTItem[] } }

const KOT_COLORS: Record<string, string> = {
  PENDING: 'border-yellow-400 bg-yellow-50',
  PREPARING: 'border-orange-400 bg-orange-50',
  READY: 'border-green-400 bg-green-50',
  DELIVERED: 'border-gray-300 bg-gray-50',
};

function Timer({ createdAt }: { createdAt: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = new Date(createdAt).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [createdAt]);
  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const color = mins >= 10 ? 'bg-red-100 text-red-700' : mins >= 5 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700';
  return (
    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${color}`}>
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
    </span>
  );
}

export default function KitchenPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'PREPARING' | 'READY'>('ALL');

  const { data: kots = [], isLoading } = useQuery<KOT[]>({
    queryKey: ['kitchen-live', user?.branchId],
    queryFn: async () => (await api.get(`/kitchen/live?branchId=${user?.branchId ?? ''}`)).data.data,
    refetchInterval: 8_000,
  });

  const kotMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/kitchen/kot/${id}/status`, { status }),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['kitchen-live'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      const labels: Record<string, string> = { PREPARING: 'Preparing', READY: 'Ready', DELIVERED: 'Delivered' };
      toast.success(`KOT marked as ${labels[variables.status] ?? variables.status}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update KOT status');
    },
  });

  const completeMutation = useMutation({
    mutationFn: (orderId: string) => api.patch(`/orders/${orderId}/status`, { status: 'COMPLETED' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kitchen-live'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Order completed and table released');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message ?? 'Could not complete order'),
  });

  const filtered = filter === 'ALL' ? kots.filter((k) => k.status !== 'DELIVERED') : kots.filter((k) => k.status === filter);

  return (
    <div className="kitchen-page space-y-5">
      <div className="kitchen-page-header flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Kitchen Display</h1>
          <p className="text-sm text-gray-500">{filtered.length} active KOTs · Auto-refreshes every 8s</p>
        </div>
        <div className="kitchen-filters flex gap-2">
          {(['ALL', 'PENDING', 'PREPARING', 'READY'] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`kitchen-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${filter === f ? `active filter-${f.toLowerCase()}` : ''}`}>
              {f}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-48 rounded-2xl animate-pulse bg-gray-200" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <div className="text-5xl mb-3">👨‍🍳</div>
          <p className="text-lg font-medium">Kitchen is clear!</p>
          <p className="text-sm">No active orders right now</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((kot) => (
            <div key={kot.id} className={`kitchen-kot-card rounded-2xl border-2 p-4 shadow-sm ${KOT_COLORS[kot.status] ?? 'border-gray-200 bg-white'}`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-bold text-gray-900 text-sm">{kot.kotNumber}</p>
                  <p className="text-xs text-gray-500">{kot.order.orderNumber} · {kot.order.table?.number ?? kot.order.type}</p>
                </div>
                <Timer createdAt={kot.createdAt} />
              </div>
              <div className="space-y-1.5 mb-4">
                {kot.order.items.map((item) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <span className="text-sm font-bold text-gray-800 shrink-0">{item.quantity}×</span>
                    <div className="flex-1">
                      <p className="text-sm text-gray-800">{item.menuItem.name}</p>
                      {item.notes && <p className="text-xs text-gray-500 italic">{item.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
              <div className="kitchen-card-actions flex gap-2">
                {kot.status === 'PENDING' && (
                  <button onClick={() => kotMutation.mutate({ id: kot.id, status: 'PREPARING' })} disabled={kotMutation.isPending}
                    className="kitchen-action kitchen-action-start flex-1 text-white py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50">
                    Start Preparing
                  </button>
                )}
                {kot.status === 'PREPARING' && (
                  <button onClick={() => kotMutation.mutate({ id: kot.id, status: 'READY' })} disabled={kotMutation.isPending}
                    className="kitchen-action kitchen-action-ready flex-1 text-white py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50">
                    ✓ Mark Ready
                  </button>
                )}
                {kot.status === 'READY' && (
                  <>
                    <button onClick={() => kotMutation.mutate({ id: kot.id, status: 'DELIVERED' })} disabled={kotMutation.isPending || completeMutation.isPending}
                      className="kitchen-action kitchen-action-delivered flex-1 text-white py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50">
                      Delivered
                    </button>
                    <button onClick={() => completeMutation.mutate(kot.order.id)} disabled={kotMutation.isPending || completeMutation.isPending}
                      className="kitchen-action kitchen-action-complete flex-1 text-white py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50">
                      Complete order
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
