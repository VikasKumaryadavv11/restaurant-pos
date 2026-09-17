import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';

type Tab = 'restaurant' | 'tax' | 'receipt' | 'printer';

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('restaurant');
  const [saved, setSaved] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);

  const { data: restaurant } = useQuery({
    queryKey: ['restaurant-info'],
    queryFn: async () => (await api.get('/settings/restaurant')).data.data,
  });

  const { data: settings } = useQuery({
    queryKey: ['settings', restaurant?.id],
    queryFn: async () => (await api.get(`/settings/${restaurant!.id}`)).data.data,
    enabled: !!restaurant?.id,
  });

  const [restForm, setRestForm] = useState({ name: '', phone: '', address: '', gstNumber: '', fssaiNumber: '' });
  const [taxForm, setTaxForm] = useState({ cgstRate: '9', sgstRate: '9', serviceCharge: '0', loyaltyRate: '1' });
  const [receiptForm, setReceiptForm] = useState({ receiptFooter: '', currency: 'INR', currencySymbol: '₹' });
  const [printerForm, setPrinterForm] = useState({ printerType: '', printerIp: '', printerPort: '' });

  useEffect(() => {
    if (restaurant) setRestForm({ name: restaurant.name ?? '', phone: restaurant.phone ?? '', address: restaurant.address ?? '', gstNumber: restaurant.gstNumber ?? '', fssaiNumber: restaurant.fssaiNumber ?? '' });
  }, [restaurant]);

  useEffect(() => {
    if (settings) {
      setTaxForm({ cgstRate: String(settings.cgstRate ?? 9), sgstRate: String(settings.sgstRate ?? 9), serviceCharge: String(settings.serviceCharge ?? 0), loyaltyRate: String(settings.loyaltyRate ?? 1) });
      setReceiptForm({ receiptFooter: settings.receiptFooter ?? '', currency: settings.currency ?? 'INR', currencySymbol: settings.currencySymbol ?? '₹' });
      setPrinterForm({ printerType: settings.printerType ?? '', printerIp: settings.printerIp ?? '', printerPort: String(settings.printerPort ?? '') });
    }
  }, [settings]);

  const restMutation = useMutation({
    mutationFn: () => api.put('/settings/restaurant', restForm),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['restaurant-info'] });
      flash();
      toast.success('Restaurant info saved');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save restaurant info');
    },
  });

  const settingsMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.put(`/settings/${restaurant!.id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      flash();
      toast.success('Settings saved');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save settings');
    },
  });

  const logoMutation = useMutation({
    mutationFn: (file: File) => { const fd = new FormData(); fd.append('logo', file); return api.post('/settings/restaurant/logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['restaurant-info'] });
      toast.success('Logo uploaded');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to upload logo');
    },
  });

  function flash() { setSaved(true); setTimeout(() => setSaved(false), 2500); }

  const TABS: { key: Tab; label: string; icon: string }[] = [
    { key: 'restaurant', label: 'Restaurant Info', icon: '🏪' },
    { key: 'tax', label: 'Tax & Charges', icon: '💰' },
    { key: 'receipt', label: 'Receipt', icon: '🧾' },
    { key: 'printer', label: 'Printer', icon: '🖨️' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-sm text-gray-500">Configure your restaurant</p>
        </div>
        {saved && <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-2 rounded-xl text-sm font-medium">✅ Saved successfully</div>}
      </div>

      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${tab === t.key ? 'bg-amber-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-amber-300'}`}>
            <span>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {/* Restaurant Info */}
      {tab === 'restaurant' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5 max-w-2xl">
          {/* Logo */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl bg-gray-100 overflow-hidden flex items-center justify-center border-2 border-dashed border-gray-200">
              {restaurant?.logo ? <img src={`http://localhost:5000${restaurant.logo}`} alt="logo" className="w-full h-full object-cover" /> : <span className="text-3xl">🍽️</span>}
            </div>
            <div>
              <button onClick={() => logoRef.current?.click()} className="text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-medium">Upload Logo</button>
              <p className="text-xs text-gray-400 mt-1">PNG, JPG up to 2MB</p>
              <input ref={logoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) logoMutation.mutate(f); }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { k: 'name', l: 'Restaurant Name', p: 'The Grand Restaurant' },
              { k: 'phone', l: 'Phone', p: '+91 9999999999' },
              { k: 'gstNumber', l: 'GST Number', p: '27AABCU9603R1ZX' },
              { k: 'fssaiNumber', l: 'FSSAI Number', p: '12345678901234' },
            ].map(({ k, l, p }) => (
              <div key={k}>
                <label className="text-xs font-medium text-gray-600 mb-1 block">{l}</label>
                <input type="text" value={restForm[k as keyof typeof restForm]} onChange={(e) => setRestForm({ ...restForm, [k]: e.target.value })} placeholder={p}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent" />
              </div>
            ))}
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Address</label>
              <textarea value={restForm.address} onChange={(e) => setRestForm({ ...restForm, address: e.target.value })} rows={2} placeholder="Full address"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent resize-none" />
            </div>
          </div>
          <button onClick={() => restMutation.mutate()} disabled={restMutation.isPending} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-6 py-2 rounded-lg text-sm font-medium">
            {restMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}

      {/* Tax & Charges */}
      {tab === 'tax' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5 max-w-lg">
          <div className="grid grid-cols-2 gap-4">
            {[
              { k: 'cgstRate', l: 'CGST Rate (%)', p: '9' },
              { k: 'sgstRate', l: 'SGST Rate (%)', p: '9' },
              { k: 'serviceCharge', l: 'Service Charge (%)', p: '0' },
              { k: 'loyaltyRate', l: 'Loyalty Points Rate', p: '1' },
            ].map(({ k, l, p }) => (
              <div key={k}>
                <label className="text-xs font-medium text-gray-600 mb-1 block">{l}</label>
                <input type="number" value={taxForm[k as keyof typeof taxForm]} onChange={(e) => setTaxForm({ ...taxForm, [k]: e.target.value })} placeholder={p} min="0" step="0.01"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent" />
              </div>
            ))}
          </div>
          <div className="bg-amber-50 rounded-xl p-4 text-sm text-amber-800">
            <p className="font-medium">Total GST: {(Number(taxForm.cgstRate) + Number(taxForm.sgstRate)).toFixed(1)}%</p>
            <p className="text-xs mt-0.5 text-amber-600">CGST {taxForm.cgstRate}% + SGST {taxForm.sgstRate}%</p>
          </div>
          <button onClick={() => settingsMutation.mutate({ cgstRate: Number(taxForm.cgstRate), sgstRate: Number(taxForm.sgstRate), serviceCharge: Number(taxForm.serviceCharge), loyaltyRate: Number(taxForm.loyaltyRate) })}
            disabled={settingsMutation.isPending} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-6 py-2 rounded-lg text-sm font-medium">
            {settingsMutation.isPending ? 'Saving...' : 'Save Tax Settings'}
          </button>
        </div>
      )}

      {/* Receipt */}
      {tab === 'receipt' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5 max-w-lg">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Currency Code</label>
              <input type="text" value={receiptForm.currency} onChange={(e) => setReceiptForm({ ...receiptForm, currency: e.target.value })} placeholder="INR"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Currency Symbol</label>
              <input type="text" value={receiptForm.currencySymbol} onChange={(e) => setReceiptForm({ ...receiptForm, currencySymbol: e.target.value })} placeholder="₹"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-gray-600 mb-1 block">Receipt Footer Message</label>
              <textarea value={receiptForm.receiptFooter} onChange={(e) => setReceiptForm({ ...receiptForm, receiptFooter: e.target.value })} rows={3} placeholder="Thank you for dining with us!"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none" />
            </div>
          </div>
          <button onClick={() => settingsMutation.mutate({ receiptFooter: receiptForm.receiptFooter, currency: receiptForm.currency, currencySymbol: receiptForm.currencySymbol })}
            disabled={settingsMutation.isPending} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-6 py-2 rounded-lg text-sm font-medium">
            {settingsMutation.isPending ? 'Saving...' : 'Save Receipt Settings'}
          </button>
        </div>
      )}

      {/* Printer */}
      {tab === 'printer' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5 max-w-lg">
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Printer Type</label>
              <select value={printerForm.printerType} onChange={(e) => setPrinterForm({ ...printerForm, printerType: e.target.value })} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm">
                <option value="">None / Browser Print</option>
                <option value="THERMAL">Thermal Printer</option>
                <option value="NETWORK">Network Printer</option>
                <option value="USB">USB Printer</option>
              </select>
            </div>
            {printerForm.printerType === 'NETWORK' && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Printer IP</label>
                  <input type="text" value={printerForm.printerIp} onChange={(e) => setPrinterForm({ ...printerForm, printerIp: e.target.value })} placeholder="192.168.1.100"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Port</label>
                  <input type="number" value={printerForm.printerPort} onChange={(e) => setPrinterForm({ ...printerForm, printerPort: e.target.value })} placeholder="9100"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" />
                </div>
              </div>
            )}
          </div>
          <button onClick={() => settingsMutation.mutate({ printerType: printerForm.printerType || null, printerIp: printerForm.printerIp || null, printerPort: printerForm.printerPort ? Number(printerForm.printerPort) : null })}
            disabled={settingsMutation.isPending} className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white px-6 py-2 rounded-lg text-sm font-medium">
            {settingsMutation.isPending ? 'Saving...' : 'Save Printer Settings'}
          </button>
        </div>
      )}
    </div>
  );
}
