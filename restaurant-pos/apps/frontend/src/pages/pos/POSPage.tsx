import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import toast from 'react-hot-toast';
import PrintModal from '../../components/pos/PrintModal';
import MenuItemImage from '../../components/shared/MenuItemImage';
import { usePrint } from '../../hooks/usePrint';
import type { ReceiptData } from '../../types/receipt';

interface Category { id: string; name: string; menuItems: MenuItem[] }
interface MenuItem  { id: string; name: string; basePrice: number; taxRate: number; isVeg: boolean; image?: string; description?: string; preparationTime?: number }
interface CartItem extends MenuItem { quantity: number }

const PAYMENT_METHODS = ['CASH', 'CARD', 'UPI', 'WALLET'];

export default function POSPage() {
  const user = useAuthStore((s) => s.user);
  const qc   = useQueryClient();
  const { buildFromPOS } = usePrint();

  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch]                 = useState('');
  const [cart, setCart]                     = useState<CartItem[]>([]);
  const [discount, setDiscount]             = useState(0);
  const [serviceCharge, setServiceCharge]   = useState(0);
  const [payMethod, setPayMethod]           = useState('CASH');
  const [splitBill, setSplitBill]           = useState(false);
  const [splitCount, setSplitCount]         = useState(2);
  const [orderType, setOrderType]           = useState<'DINE_IN' | 'TAKEAWAY' | 'DELIVERY'>('DINE_IN');
  const [dietFilter, setDietFilter]         = useState<'ALL' | 'VEG' | 'NON_VEG'>('ALL');
  const [tableId, setTableId]               = useState('');
  const [tableNumber, setTableNumber]       = useState('');
  const [amountPaid, setAmountPaid]         = useState<number | ''>('');

  // After order+bill creation, store full receipt data including QR
  const [receiptData, setReceiptData]   = useState<ReceiptData | null>(null);
  const [billId, setBillId]             = useState<string | null>(null);
  const [billNumber, setBillNumber]     = useState<string | null>(null);
  const [savedOrderId, setSavedOrderId] = useState<string | null>(null);
  const [placedOrderNum, setPlacedOrderNum] = useState<string | null>(null);
  const [showPrint, setShowPrint]       = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data: categories = [], isLoading } = useQuery<Category[]>({
    queryKey: ['pos-menu'],
    queryFn: async () => (await api.get('/menu/public')).data.data,
    refetchInterval: 60_000,
  });

  const { data: tables = [] } = useQuery<{ id: string; number: string }[]>({
    queryKey: ['tables-available'],
    queryFn: async () =>
      (await api.get(`/tables?branchId=${user?.branchId ?? ''}&status=AVAILABLE`)).data.data,
    enabled: orderType === 'DINE_IN',
    refetchInterval: orderType === 'DINE_IN' ? 15_000 : false,
  });

  // ── Derived ───────────────────────────────────────────────────────────────
  const allItems     = categories.flatMap((c) => c.menuItems);
  const displayItems = activeCategory === 'all'
    ? allItems
    : (categories.find((c) => c.id === activeCategory)?.menuItems ?? []);
  const filtered = displayItems.filter((i) =>
    i.name.toLowerCase().includes(search.toLowerCase()) &&
    (dietFilter === 'ALL' || (dietFilter === 'VEG' ? i.isVeg : !i.isVeg))
  );

  const subtotal  = cart.reduce((s, i) => s + Number(i.basePrice) * i.quantity, 0);
  const rawTaxAmount = cart.reduce((s, i) => s + (Number(i.basePrice) * i.quantity * Number(i.taxRate)) / 100, 0);
  const taxAmount = subtotal > 0 ? rawTaxAmount * Math.max(0, subtotal - discount) / subtotal : 0;
  const svcAmount = (subtotal * serviceCharge) / 100;
  const total     = Math.round(subtotal + taxAmount + svcAmount - discount);
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const perPerson = splitBill && splitCount > 1 ? (total / splitCount).toFixed(2) : null;
  const changeAmt = typeof amountPaid === 'number' && amountPaid > total
    ? amountPaid - total : 0;

  // ── Cart helpers ──────────────────────────────────────────────────────────
  function addToCart(item: MenuItem) {
    setCart((prev) => {
      const ex = prev.find((c) => c.id === item.id);
      if (ex) return prev.map((c) => c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c);
      return [...prev, { ...item, quantity: 1 }];
    });
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) =>
      prev.map((c) => c.id === id ? { ...c, quantity: c.quantity + delta } : c)
          .filter((c) => c.quantity > 0)
    );
  }

  function resetAll() {
    setCart([]); setDiscount(0); setServiceCharge(0);
    setTableId(''); setTableNumber(''); setAmountPaid('');
    setSplitBill(false); setSplitCount(2);
    setReceiptData(null); setBillId(null); setBillNumber(null); setSavedOrderId(null);
    setPlacedOrderNum(null);
  }

  // ── Build receipt from bill API response (includes QR) ───────────────────
  function buildReceiptFromBill(
    bill: any,
    order: any,
    cartItems: CartItem[],
    snap: { payMethod: string; amountPaid?: number; splitCount?: number }
  ): ReceiptData {
    const base = buildFromPOS({
      orderNumber:         order.orderNumber,
      orderType,
      tableNumber:         tableNumber || undefined,
      waiterName:          user?.name,
      items:               cartItems.map((i) => ({
        name:      i.name,
        quantity:  i.quantity,
        basePrice: Number(i.basePrice),
        taxRate:   Number(i.taxRate),
      })),
      subtotal:            Number(bill.subtotal),
      taxAmount:           Number(bill.cgst ?? 0) + Number(bill.sgst ?? 0),
      serviceChargeAmount: Number(bill.serviceCharge ?? 0),
      discount:            Number(bill.discount ?? 0),
      total:               Number(bill.totalAmount),
      paymentMethod:       snap.payMethod,
      amountPaid:          snap.amountPaid,
      splitCount:          snap.splitCount,
    });

    // Attach UPI QR data if present
    const upi = bill.upiPayment;
    if (upi) {
      // qrImageBase64 from QRCode.toDataURL() already includes the
      // "data:image/png;base64," prefix. Guard in case it ever doesn't.
      const qrSrc = upi.qrImageBase64
        ? upi.qrImageBase64.startsWith('data:')
          ? upi.qrImageBase64
          : `data:image/png;base64,${upi.qrImageBase64}`
        : undefined;

      return {
        ...base,
        billStatus:        upi.status === 'PAID' ? 'PAID' : 'PENDING',
        upiQrImage:        qrSrc,
        upiQrData:         upi.qrData,
        upiId:             upi.upiId,
        upiTransactionRef: upi.transactionRef,
        upiTransactionId:  upi.providerTxnId ?? undefined,
        upiPaidAt:         upi.paidAt
          ? new Date(upi.paidAt).toLocaleString('en-IN')
          : undefined,
      };
    }

    return base;
  }

  // ── Place Order then immediately create Bill ──────────────────────────────
  const orderMutation = useMutation({
    mutationFn: async () => {
      if (!user?.branchId) throw new Error('Branch not assigned to your account');
      if (cart.length === 0) throw new Error('Cart is empty');
      if (orderType === 'DINE_IN' && !tableId) throw new Error('Select an available table for dine-in');

      // Step 1: Create order
      const orderRes = await api.post('/orders', {
        branchId: user.branchId,
        tableId:  orderType === 'DINE_IN' && tableId ? tableId : undefined,
        type:     orderType,
        items:    cart.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
      });
      const order = orderRes.data.data;

      // Step 2: Create bill
      // For UPI — generate QR and keep bill PENDING
      // For Cash/Card/Wallet — mark bill PAID immediately
      const isUpi = payMethod === 'UPI';
      const billPayload = isUpi
        ? { orderId: order.id, generateUpiQr: true, customDiscount: discount, customServiceChargeRate: serviceCharge, payments: [] }
        : {
            orderId: order.id,
            generateUpiQr: false,
            customDiscount: discount,
            customServiceChargeRate: serviceCharge,
            // Send method only; server auto-fills amount from its own calculation
            payments: [{ method: payMethod as 'CASH' | 'CARD' | 'WALLET', amount: 0 }],
          };

      setCreatingBill(true);
      const billRes = await api.post('/billing', billPayload);
      const bill = billRes.data.data.bill;

      return { order, bill, cartSnapshot: [...cart] };
    },
    onSuccess: ({ order, bill, cartSnapshot }) => {
      setCreatingBill(false);
      const snap = {
        payMethod,
        amountPaid: typeof amountPaid === 'number' && amountPaid > 0 ? amountPaid : undefined,
        splitCount: splitBill ? splitCount : undefined,
      };

      const receipt = buildReceiptFromBill(bill, order, cartSnapshot, snap);
      setReceiptData(receipt);
      setBillId(bill.id);
      setBillNumber(bill.billNumber);
      setSavedOrderId(order.id);
      setPlacedOrderNum(order.orderNumber);

      resetCart();
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['tables-available'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Order #${order.orderNumber} — Bill #${bill.billNumber} created!`);
    },
    onError: (err: any) => {
      setCreatingBill(false);
      toast.error(err?.response?.data?.message ?? err?.message ?? 'Failed to place order');
    },
  });

  // Separate resetCart (doesn't clear receipt/bill state)
  function resetCart() {
    setCart([]); setDiscount(0); setServiceCharge(0);
    setTableId(''); setTableNumber(''); setAmountPaid('');
    setSplitBill(false); setSplitCount(2);
  }

  // When UPI payment confirmed — update receipt to PAID stamp
  function handlePaymentConfirmed(txnId: string) {
    setReceiptData((prev) => prev ? {
      ...prev,
      billStatus:       'PAID',
      upiTransactionId: txnId || undefined,
      upiPaidAt:        new Date().toLocaleString('en-IN'),
      paymentMethod:    'UPI',
    } : prev);
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  }

  return (
    <div className="pos-layout">

      {/* ── Left Panel ── */}
      <div className="pos-left">
        <div className="pos-toolbar">
          <input
            type="text"
            placeholder="🔍  Search menu items…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input"
          />
          <select
            value={orderType}
            onChange={(e) => {
              setOrderType(e.target.value as 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY');
              setTableId(''); setTableNumber('');
            }}
            className="form-select"
          >
            <option value="DINE_IN">Dine In</option>
            <option value="TAKEAWAY">Takeaway</option>
            <option value="DELIVERY">Delivery</option>
          </select>
          {orderType === 'DINE_IN' && (
            <select
              value={tableId}
              onChange={(e) => {
                setTableId(e.target.value);
                setTableNumber(tables.find((t) => t.id === e.target.value)?.number ?? '');
              }}
              className="form-select"
            >
              <option value="">Select Table</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>Table {t.number}</option>
              ))}
            </select>
          )}
          <select value={dietFilter} onChange={(e) => setDietFilter(e.target.value as typeof dietFilter)} className="form-select" aria-label="Filter by dietary preference">
            <option value="ALL">Veg & Non-Veg</option><option value="VEG">Vegetarian</option><option value="NON_VEG">Non-Vegetarian</option>
          </select>
        </div>

        {/* Category Tabs */}
        <div className="pos-cats">
          <button
            onClick={() => setActiveCategory('all')}
            className={`pos-cat-btn${activeCategory === 'all' ? ' active' : ''}`}
          >
            All ({allItems.length})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCategory(c.id)}
              className={`pos-cat-btn${activeCategory === c.id ? ' active' : ''}`}
            >
              {c.name} ({c.menuItems.length})
            </button>
          ))}
        </div>

        {/* Menu Grid */}
        <div className="pos-grid">
          {isLoading ? (
            [...Array(8)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 160, borderRadius: 'var(--r-lg)' }} />
            ))
          ) : filtered.length === 0 ? (
            <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: 'var(--sp-16)', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: 40, marginBottom: 'var(--sp-3)' }}>🔍</div>
              <p>No items found</p>
            </div>
          ) : filtered.map((item) => {
            const inCart = cart.find((c) => c.id === item.id);
            return (
              <button
                key={item.id}
                onClick={() => addToCart(item)}
                title={`${item.description ?? item.name} · about ${item.preparationTime ?? 15} min`}
                className={`pos-item${inCart ? ' in-cart' : ''}`}
              >
                <div className="pos-item-img">
                  <MenuItemImage src={item.image} name={item.name} isVeg={item.isVeg} />
                  {inCart && <div className="pos-item-badge">{inCart.quantity}</div>}
                  <div className={`pos-item-veg ${item.isVeg ? 'veg' : 'nonveg'}`}>
                    <div className="pos-item-veg-dot" />
                  </div>
                </div>
                <div className="pos-item-info">
                  <div className="pos-item-name">{item.name}</div>
                  <div className="pos-item-price">₹{Number(item.basePrice).toFixed(0)}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Right Panel — Cart ── */}
      <div className="pos-cart">
        <div className="pos-cart-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
            <span className="pos-cart-title">Bill</span>
            {cartCount > 0 && <span className="pos-cart-count">{cartCount}</span>}
          </div>
          {cart.length > 0 && (
            <button className="pos-cart-clear" onClick={resetAll}>Clear</button>
          )}
        </div>

        {/* Empty state */}
        {cart.length === 0 && !placedOrderNum && (
          <div className="pos-cart-empty">
            <div className="pos-cart-empty-icon">🛒</div>
            <div className="pos-cart-empty-text">Tap items to add</div>
          </div>
        )}

        {/* Cart Items */}
        {cart.length > 0 && (
          <div className="pos-cart-items">
            {cart.map((item) => (
              <div key={item.id} className="cart-item">
                <MenuItemImage src={item.image} name={item.name} isVeg={item.isVeg} className="cart-item-thumb" />
                <div className="cart-item-info">
                  <div className="cart-item-name">{item.name}</div>
                  <div className="cart-item-price">
                    ₹{(Number(item.basePrice) * item.quantity).toFixed(0)}
                  </div>
                </div>
                <div className="cart-qty-ctrl">
                  <button className="cart-qty-btn minus" onClick={() => updateQty(item.id, -1)}>−</button>
                  <span className="cart-qty-num">{item.quantity}</span>
                  <button className="cart-qty-btn plus"  onClick={() => updateQty(item.id, +1)}>+</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Cart Footer */}
        {cart.length > 0 && (
          <div className="pos-cart-footer">

            {/* Charges */}
            <div className="pos-charges">
              <div className="pos-charge-row">
                <span className="pos-charge-label">Discount (₹)</span>
                <input
                  type="number"
                  value={discount}
                  onChange={(e) => setDiscount(Math.min(subtotal, Math.max(0, Number(e.target.value))))}
                  min="0"
                  className="pos-charge-input"
                />
              </div>
              <div className="pos-charge-row">
                <span className="pos-charge-label">Svc Charge (%)</span>
                <input
                  type="number"
                  value={serviceCharge}
                  onChange={(e) => setServiceCharge(Math.min(20, Math.max(0, Number(e.target.value))))}
                  min="0" max="20"
                  className="pos-charge-input"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="pos-summary">
              <div className="pos-summary-row"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
              <div className="pos-summary-row"><span>Tax (GST)</span><span>₹{taxAmount.toFixed(2)}</span></div>
              {svcAmount > 0 && (
                <div className="pos-summary-row"><span>Service Charge</span><span>₹{svcAmount.toFixed(2)}</span></div>
              )}
              {discount > 0 && (
                <div className="pos-summary-row discount"><span>Discount</span><span>−₹{discount.toFixed(2)}</span></div>
              )}
            </div>

            <div className="pos-total-row">
              <span>Total</span>
              <span className="pos-total-amount">₹{total.toFixed(2)}</span>
            </div>

            {/* Split Bill */}
            <div className="pos-split">
              <label className="pos-split-label">
                <input
                  type="checkbox"
                  checked={splitBill}
                  onChange={(e) => setSplitBill(e.target.checked)}
                />
                Split Bill
              </label>
              {splitBill && (
                <input
                  type="number"
                  value={splitCount}
                  onChange={(e) => setSplitCount(Math.max(2, Number(e.target.value)))}
                  min="2" max="10"
                  className="pos-split-input"
                />
              )}
              {perPerson && <span className="pos-split-per">₹{perPerson}/person</span>}
            </div>

            {/* Payment Method */}
            <div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 'var(--sp-1)' }}>
                Payment Method
              </p>
              <div className="pos-payment-methods">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    onClick={() => setPayMethod(m)}
                    className={`pos-pay-btn${payMethod === m ? ' active' : ''}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Amount Paid — cash only */}
            {payMethod === 'CASH' && (
              <>
                <div className="pos-charge-row">
                  <span className="pos-charge-label">Amount Paid</span>
                  <input
                    type="number"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value === '' ? '' : Number(e.target.value))}
                    min={total}
                    placeholder={String(total)}
                    className="pos-charge-input"
                  />
                </div>
                {changeAmt > 0 && (
                  <div className="pos-summary-row" style={{ color: 'var(--success)', fontWeight: 600 }}>
                    <span>Change</span>
                    <span>₹{changeAmt.toFixed(2)}</span>
                  </div>
                )}
              </>
            )}

            {/* UPI hint */}
            {payMethod === 'UPI' && (
              <div style={{
                fontSize: 'var(--text-xs)',
                color: '#7c3aed',
                background: '#f5f3ff',
                borderRadius: 'var(--r-sm)',
                padding: '6px 10px',
                textAlign: 'center',
              }}>
                📱 A QR code will be generated for the customer to scan
              </div>
            )}

            {/* Place Order + Create Bill */}
            {orderType === 'DINE_IN' && !tableId && (
              <p className="form-hint" role="status" style={{ marginBottom: 'var(--sp-2)' }}>
                Select an available table above, or change the order type to Takeaway.
              </p>
            )}
            <button
              onClick={() => orderMutation.mutate()}
              disabled={orderMutation.isPending || creatingBill || cart.length === 0 || !user?.branchId}
              className="btn btn-primary btn-full"
              style={{ padding: '12px', fontSize: 'var(--text-md)' }}
            >
              {(orderMutation.isPending || creatingBill) ? <span className="spinner" /> : null}
              {orderMutation.isPending
                ? 'Placing Order…'
                : creatingBill
                ? 'Generating Bill…'
                : `Place Order · ₹${total.toFixed(2)}`}
            </button>
          </div>
        )}

        {/* ── Post-Order Success Panel ── */}
        {placedOrderNum && receiptData && (
          <div className="pos-cart-footer">
            <div className="pos-receipt-success">
              <div className="pos-receipt-success-text">
                ✅ Order #{placedOrderNum}
                {billNumber && ` · Bill #${billNumber}`}
              </div>
              <div className="pos-receipt-btns">
                <button
                  onClick={() => setShowPrint(true)}
                  className="btn btn-success btn-sm"
                  style={{ flex: 1 }}
                >
                  🖨️ Print Bill
                </button>
                <button
                  onClick={resetAll}
                  className="btn btn-ghost btn-sm"
                  style={{ flex: 1 }}
                >
                  New Order
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Print Modal ── */}
      {showPrint && receiptData && (
        <PrintModal
          data={receiptData}
          billId={billId ?? undefined}
          billNumber={billNumber ?? undefined}
          orderId={savedOrderId ?? undefined}
          onClose={() => setShowPrint(false)}
          onPaymentConfirmed={handlePaymentConfirmed}
        />
      )}
    </div>
  );
}
