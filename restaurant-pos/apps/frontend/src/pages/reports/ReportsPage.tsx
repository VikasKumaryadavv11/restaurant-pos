import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type ReportTab = 'sales' | 'items' | 'categories' | 'tax' | 'expenses';

function today() { return new Date().toISOString().split('T')[0]; }
function daysAgo(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().split('T')[0]; }
function monthStart() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }

export default function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<ReportTab>('sales');
  const [range, setRange] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());

  const effectiveStart = range === 'today' ? today() : range === 'week' ? daysAgo(6) : range === 'month' ? monthStart() : startDate;
  const effectiveEnd = range === 'custom' ? endDate : today();

  const params = `branchId=${user?.branchId ?? ''}&startDate=${effectiveStart}&endDate=${effectiveEnd}`;
  const { data: salesData, isLoading: salesLoading } = useQuery({
    queryKey: ['report-sales', params],
    queryFn: async () => (await api.get(`/reports/sales?${params}`)).data.data,
    enabled: tab === 'sales',
  });

  const { data: itemsData = [], isLoading: itemsLoading } = useQuery({
    queryKey: ['report-items', params],
    queryFn: async () => (await api.get(`/reports/items?${params}`)).data.data,
    enabled: tab === 'items',
  });

  const { data: categoryData = [], isLoading: categoryLoading } = useQuery({
    queryKey: ['report-categories', params],
    queryFn: async () => (await api.get(`/reports/categories?${params}`)).data.data,
    enabled: tab === 'categories',
  });

  const { data: taxData, isLoading: taxLoading } = useQuery({
    queryKey: ['report-tax', params],
    queryFn: async () => (await api.get(`/reports/tax?${params}`)).data.data,
    enabled: tab === 'tax',
  });

  const { data: expData, isLoading: expLoading } = useQuery({
    queryKey: ['report-expenses', params],
    queryFn: async () => (await api.get(`/reports/expenses?${params}`)).data.data,
    enabled: tab === 'expenses',
  });

  const paymentTotal = Object.values((salesData?.byPaymentMethod ?? {}) as Record<string, number>)
    .reduce((sum, amount) => sum + Number(amount), 0);

  function exportCSV(rows: Record<string, unknown>[], filename: string) {
    if (!rows.length) return;
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(','), ...rows.map((r) => keys.map((k) => `"${r[k] ?? ''}"`).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${filename}-${effectiveStart}-${effectiveEnd}.csv`;
    a.click();
  }

  return (
    <div className="reports-page space-y-5">
      <div className="reports-header">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="reports-date-range">{effectiveStart} <span>to</span> {effectiveEnd}</p>
        </div>
        <div className="reports-header-note"><span className="live-dot" /> Sales overview</div>
      </div>

      {/* Date range */}
      <div className="reports-toolbar flex flex-wrap gap-2 items-center">
        {(['today', 'week', 'month', 'custom'] as const).map((r) => (
          <button key={r} onClick={() => setRange(r)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors capitalize ${range === r ? 'bg-amber-500 text-white border-amber-500' : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300'}`}>
            {r === 'today' ? 'Today' : r === 'week' ? 'Last 7 Days' : r === 'month' ? 'This Month' : 'Custom'}
          </button>
        ))}
        {range === 'custom' && (
          <>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs" />
            <span className="text-gray-400 text-xs">to</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs" />
          </>
        )}
      </div>

      {/* Report tabs */}
      <div className="reports-tabs flex gap-2 border-b border-gray-200" role="tablist" aria-label="Report type">
        {(['sales', 'items', 'categories', 'tax', 'expenses'] as ReportTab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`report-tab px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${tab === t ? 'active border-amber-500 text-amber-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'items' ? 'Item Sales' : t === 'categories' ? 'Categories' : t}
          </button>
        ))}
      </div>

      {/* Sales Report */}
      {tab === 'sales' && (
        <div className="space-y-4">
          {salesLoading ? <div className="text-center py-8 text-gray-400">Loading...</div> : !salesData ? null : (
            <>
              <div className="reports-summary-grid reports-metrics-grid grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[ 
                  { label: 'Total Revenue', value: `₹${Number(salesData.totalRevenue).toFixed(2)}`, color: 'bg-green-50 text-green-700' },
                  { label: 'Total Bills', value: salesData.totalBills, color: 'bg-blue-50 text-blue-700' },
                  { label: 'Avg Bill Value', value: `₹${Number(salesData.avgBillValue).toFixed(2)}`, color: 'bg-purple-50 text-purple-700' },
                  { label: 'Total Tax', value: `₹${Number(salesData.totalTax).toFixed(2)}`, color: 'bg-orange-50 text-orange-700' },
                  { label: 'Total Discount', value: `₹${Number(salesData.totalDiscount).toFixed(2)}`, color: 'bg-red-50 text-red-700' },
                ].map(({ label, value, color }) => (
                  <div key={label} className={`report-stat-card rounded-xl p-4 ${color}`}>
                    <p className="report-stat-label text-xs font-medium opacity-70">{label}</p>
                    <p className="report-stat-value text-xl font-bold mt-1">{value}</p>
                  </div>
                ))}
              </div>

              {/* Payment methods */}
              {salesData.byPaymentMethod && Object.keys(salesData.byPaymentMethod).length > 0 && (
                <div className="report-panel bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-gray-900">By Payment Method</h3>
                    <button onClick={() => exportCSV(salesData.daily ?? [], 'sales')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg font-medium">
                      Export CSV
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {Object.entries(salesData.byPaymentMethod as Record<string, number>).map(([method, amount]) => (
                      <div key={method} className="report-payment-card bg-gray-50 rounded-xl px-4 py-3 text-center">
                        <p className="text-xs text-gray-500">{method}</p>
                        <p className="font-bold text-gray-900">₹{Number(amount).toFixed(2)}</p>
                        <div className="report-payment-track" aria-label={`${paymentTotal ? Math.round(Number(amount) / paymentTotal * 100) : 0}% of revenue`}>
                          <span style={{ width: `${paymentTotal ? Number(amount) / paymentTotal * 100 : 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Daily breakdown */}
              {salesData.daily?.length > 0 && (
                <div className="report-panel bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="report-panel-header p-5 border-b"><div><h3 className="font-semibold text-gray-900">Daily Breakdown</h3><p>Sales totals for each day in this period</p></div></div>
                  <div className="overflow-x-auto">
                    <table className="report-table w-full text-sm">
                      <thead><tr className="bg-gray-50 text-gray-500 text-xs uppercase"><th className="text-left px-5 py-3">Date</th><th className="text-left px-5 py-3">Revenue</th><th className="text-left px-5 py-3">Bills</th><th className="text-left px-5 py-3">Tax</th><th className="text-left px-5 py-3">Discount</th></tr></thead>
                      <tbody>
                        {salesData.daily.map((d: { date: string; revenue: number; bills?: number; billCount?: number; tax?: number; totalTax?: number; discount?: number; totalDiscount?: number }) => (
                          <tr key={d.date} className="border-t border-gray-50 hover:bg-gray-50/50">
                            <td className="px-5 py-3 font-medium">{d.date}</td>
                            <td className="px-5 py-3 text-green-600 font-medium">₹{Number(d.revenue).toFixed(2)}</td>
                            <td className="px-5 py-3 report-number-cell">{Number(d.bills ?? d.billCount ?? 0)}</td>
                            <td className="px-5 py-3 report-number-cell">₹{Number(d.tax ?? d.totalTax ?? 0).toFixed(2)}</td>
                            <td className="px-5 py-3 report-number-cell">₹{Number(d.discount ?? d.totalDiscount ?? 0).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Item Sales */}
      {tab === 'items' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b">
            <h3 className="font-semibold text-gray-900">Item Sales Report</h3>
            <button onClick={() => exportCSV(itemsData as Record<string, unknown>[], 'item-sales')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg font-medium">Export CSV</button>
          </div>
          {itemsLoading ? <div className="p-8 text-center text-gray-400">Loading...</div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50 text-gray-500 text-xs uppercase"><th className="text-left px-5 py-3">Item</th><th className="text-left px-5 py-3">Category</th><th className="text-left px-5 py-3">Qty Sold</th><th className="text-left px-5 py-3">Revenue</th></tr></thead>
                <tbody>
                  {(itemsData as { menuItemId: string; name: string; category: string; _sum: { quantity: number; totalPrice: number } }[]).length === 0 ? (
                    <tr><td colSpan={4} className="text-center py-8 text-gray-400">No data for this period</td></tr>
                  ) : (itemsData as { menuItemId: string; name: string; category: string; _sum: { quantity: number; totalPrice: number } }[]).map((item) => (
                    <tr key={item.menuItemId} className="border-t border-gray-50 hover:bg-gray-50/50">
                      <td className="px-5 py-3 font-medium text-gray-900">{item.name}</td>
                      <td className="px-5 py-3 text-gray-600">{item.category}</td>
                      <td className="px-5 py-3 font-bold text-amber-600">{item._sum.quantity}</td>
                      <td className="px-5 py-3 font-medium text-green-600">₹{Number(item._sum.totalPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'categories' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between p-5 border-b">
            <h3 className="font-semibold text-gray-900">Category Sales Report</h3>
            <button onClick={() => exportCSV(categoryData as Record<string, unknown>[], 'category-sales')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg font-medium">Export CSV</button>
          </div>
          {categoryLoading ? <div className="p-8 text-center text-gray-400">Loading...</div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50 text-gray-500 text-xs uppercase"><th className="text-left px-5 py-3">Category</th><th className="text-left px-5 py-3">Qty Sold</th><th className="text-left px-5 py-3">Revenue</th></tr></thead>
                <tbody>{categoryData.length === 0 ? <tr><td colSpan={3} className="text-center py-8 text-gray-400">No data for this period</td></tr> : categoryData.map((row: { category: string; quantity: number; revenue: number }) => <tr key={row.category} className="border-t border-gray-50"><td className="px-5 py-3 font-medium">{row.category}</td><td className="px-5 py-3">{row.quantity}</td><td className="px-5 py-3 text-green-600 font-medium">₹{Number(row.revenue).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tax Report */}
      {tab === 'tax' && (
        <div className="space-y-4">
          {taxLoading ? <div className="text-center py-8 text-gray-400">Loading...</div> : !taxData ? null : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                {[
                  { label: 'Subtotal', value: `₹${Number(taxData.totals?.subtotal ?? 0).toFixed(2)}` },
                  { label: 'CGST', value: `₹${Number(taxData.totals?.cgst ?? 0).toFixed(2)}` },
                  { label: 'SGST', value: `₹${Number(taxData.totals?.sgst ?? 0).toFixed(2)}` },
                  { label: 'IGST', value: `₹${Number(taxData.totals?.igst ?? 0).toFixed(2)}` },
                  { label: 'Total', value: `₹${Number(taxData.totals?.total ?? 0).toFixed(2)}` },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
                    <p className="text-xs text-gray-500">{label}</p>
                    <p className="text-lg font-bold text-gray-900 mt-1">{value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b">
                  <h3 className="font-semibold">Tax Bills</h3>
                  <button onClick={() => exportCSV(taxData.bills ?? [], 'tax')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg font-medium">Export CSV</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-gray-50 text-gray-500 text-xs uppercase"><th className="text-left px-5 py-3">Bill #</th><th className="text-left px-5 py-3">Date</th><th className="text-left px-5 py-3">Subtotal</th><th className="text-left px-5 py-3">CGST</th><th className="text-left px-5 py-3">SGST</th><th className="text-left px-5 py-3">Total</th></tr></thead>
                    <tbody>
                      {(taxData.bills ?? []).slice(0, 50).map((b: { billNumber: string; createdAt: string; subtotal: number; cgst: number; sgst: number; totalAmount: number }) => (
                        <tr key={b.billNumber} className="border-t border-gray-50 hover:bg-gray-50/50">
                          <td className="px-5 py-3 font-medium">{b.billNumber}</td>
                          <td className="px-5 py-3 text-gray-500">{new Date(b.createdAt).toLocaleDateString('en-IN')}</td>
                          <td className="px-5 py-3">₹{Number(b.subtotal).toFixed(2)}</td>
                          <td className="px-5 py-3">₹{Number(b.cgst).toFixed(2)}</td>
                          <td className="px-5 py-3">₹{Number(b.sgst).toFixed(2)}</td>
                          <td className="px-5 py-3 font-medium">₹{Number(b.totalAmount).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Expenses */}
      {tab === 'expenses' && (
        <div className="space-y-4">
          {expLoading ? <div className="text-center py-8 text-gray-400">Loading...</div> : !expData ? null : (
            <>
              <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 inline-block">
                <p className="text-xs text-gray-500">Total Expenses</p>
                <p className="text-2xl font-bold text-red-600">₹{Number(expData.total ?? 0).toFixed(2)}</p>
              </div>
              {expData.byCategory && (
                <div className="flex flex-wrap gap-3">
                  {Object.entries(expData.byCategory as Record<string, number>).map(([cat, amt]) => (
                    <div key={cat} className="bg-white rounded-xl px-4 py-3 shadow-sm border border-gray-100">
                      <p className="text-xs text-gray-500">{cat}</p>
                      <p className="font-bold text-gray-900">₹{Number(amt).toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b">
                  <h3 className="font-semibold">Expense Details</h3>
                  <button onClick={() => exportCSV(expData.expenses ?? [], 'expenses')} className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-lg font-medium">Export CSV</button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-gray-50 text-gray-500 text-xs uppercase"><th className="text-left px-5 py-3">Date</th><th className="text-left px-5 py-3">Category</th><th className="text-left px-5 py-3">Description</th><th className="text-left px-5 py-3">Amount</th></tr></thead>
                    <tbody>
                      {(expData.expenses ?? []).length === 0 ? (
                        <tr><td colSpan={4} className="text-center py-8 text-gray-400">No expenses for this period</td></tr>
                      ) : (expData.expenses as { id: string; expenseDate: string; category: { name: string }; description: string; amount: number }[]).map((e) => (
                        <tr key={e.id} className="border-t border-gray-50 hover:bg-gray-50/50">
                          <td className="px-5 py-3 text-gray-500">{new Date(e.expenseDate).toLocaleDateString('en-IN')}</td>
                          <td className="px-5 py-3 text-gray-600">{e.category.name}</td>
                          <td className="px-5 py-3 text-gray-700">{e.description}</td>
                          <td className="px-5 py-3 font-medium text-red-600">₹{Number(e.amount).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
