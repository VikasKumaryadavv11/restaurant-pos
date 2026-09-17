import { forwardRef } from 'react';
import type { ReceiptData } from '../../types/receipt';

interface ReceiptProps {
  data: ReceiptData;
  mode?: 'thermal' | 'a4';
}

const Receipt = forwardRef<HTMLDivElement, ReceiptProps>(({ data, mode = 'thermal' }, ref) => {
  const sym  = data.currencySymbol || '₹';
  const fmt  = (n: number) => `${sym}${Number(n).toFixed(2)}`;
  const isA4 = mode === 'a4';

  const hasUpi  = !!(data.upiQrImage || data.upiId);
  const isPaid  = data.billStatus === 'PAID';

  return (
    <div ref={ref} className={`receipt-root ${isA4 ? 'receipt-a4' : 'receipt-thermal'}`}>

      {/* ── Header ── */}
      <div className="receipt-header">
        {data.restaurantLogo && (
          <img
            src={data.restaurantLogo.startsWith('http') ? data.restaurantLogo : `http://localhost:5000${data.restaurantLogo}`}
            alt="logo"
            className="receipt-logo"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        )}
        <div className="receipt-restaurant-name">{data.restaurantName}</div>
        {data.restaurantAddress && <div className="receipt-meta-line">{data.restaurantAddress}</div>}
        {data.restaurantPhone   && <div className="receipt-meta-line">📞 {data.restaurantPhone}</div>}
        {data.gstNumber         && <div className="receipt-meta-line">GSTIN: {data.gstNumber}</div>}
        {data.fssaiNumber       && <div className="receipt-meta-line">FSSAI: {data.fssaiNumber}</div>}
      </div>

      <div className="receipt-divider-dashed" />

      {/* ── Invoice Info ── */}
      <div className="receipt-info-grid">
        <div className="receipt-info-row">
          <span className="receipt-info-label">Invoice #</span>
          <span className="receipt-info-value">{data.invoiceNumber}</span>
        </div>
        <div className="receipt-info-row">
          <span className="receipt-info-label">Order #</span>
          <span className="receipt-info-value">{data.orderNumber}</span>
        </div>
        <div className="receipt-info-row">
          <span className="receipt-info-label">Date</span>
          <span className="receipt-info-value">{data.dateTime}</span>
        </div>
        <div className="receipt-info-row">
          <span className="receipt-info-label">Type</span>
          <span className="receipt-info-value">{data.orderType}</span>
        </div>
        {data.tableNumber && (
          <div className="receipt-info-row">
            <span className="receipt-info-label">Table</span>
            <span className="receipt-info-value">Table {data.tableNumber}</span>
          </div>
        )}
        {data.customerName && (
          <div className="receipt-info-row">
            <span className="receipt-info-label">Customer</span>
            <span className="receipt-info-value">{data.customerName}</span>
          </div>
        )}
        {data.waiterName && (
          <div className="receipt-info-row">
            <span className="receipt-info-label">Served by</span>
            <span className="receipt-info-value">{data.waiterName}</span>
          </div>
        )}
      </div>

      <div className="receipt-divider-dashed" />

      {/* ── Items ── */}
      {isA4 ? (
        <table className="receipt-items-table">
          <thead>
            <tr>
              <th className="receipt-th-item">Item</th>
              <th className="receipt-th-qty">Qty</th>
              <th className="receipt-th-price">Rate</th>
              <th className="receipt-th-total">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, i) => (
              <tr key={i} className="receipt-item-row">
                <td className="receipt-td-item">
                  {item.name}
                  {item.taxRate ? <span className="receipt-tax-tag">GST {item.taxRate}%</span> : null}
                </td>
                <td className="receipt-td-qty">{item.quantity}</td>
                <td className="receipt-td-price">{fmt(item.unitPrice)}</td>
                <td className="receipt-td-total">{fmt(item.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="receipt-items-thermal">
          {data.items.map((item, i) => (
            <div key={i} className="receipt-item-thermal">
              <div className="receipt-item-thermal-name">
                {item.name}
                {item.taxRate ? <span className="receipt-tax-tag">GST {item.taxRate}%</span> : null}
              </div>
              <div className="receipt-item-thermal-row">
                <span>{item.quantity} × {fmt(item.unitPrice)}</span>
                <span>{fmt(item.totalPrice)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="receipt-divider-dashed" />

      {/* ── Totals ── */}
      <div className="receipt-totals">
        <div className="receipt-total-row">
          <span>Subtotal</span>
          <span>{fmt(data.subtotal)}</span>
        </div>
        {data.cgst !== undefined && data.cgst > 0 && (
          <div className="receipt-total-row">
            <span>CGST</span>
            <span>{fmt(data.cgst)}</span>
          </div>
        )}
        {data.sgst !== undefined && data.sgst > 0 && (
          <div className="receipt-total-row">
            <span>SGST</span>
            <span>{fmt(data.sgst)}</span>
          </div>
        )}
        {!data.cgst && !data.sgst && data.taxAmount > 0 && (
          <div className="receipt-total-row">
            <span>Tax (GST)</span>
            <span>{fmt(data.taxAmount)}</span>
          </div>
        )}
        {data.serviceCharge !== undefined && data.serviceCharge > 0 && (
          <div className="receipt-total-row">
            <span>Service Charge</span>
            <span>{fmt(data.serviceCharge)}</span>
          </div>
        )}
        {data.discount !== undefined && data.discount > 0 && (
          <div className="receipt-total-row receipt-discount-row">
            <span>Discount</span>
            <span>− {fmt(data.discount)}</span>
          </div>
        )}
      </div>

      <div className="receipt-divider-solid" />

      <div className="receipt-grand-total-row">
        <span>GRAND TOTAL</span>
        <span>{fmt(data.grandTotal)}</span>
      </div>

      <div className="receipt-divider-dashed" />

      {/* ── Payment Method — always shown ── */}
      <div className="receipt-totals">
        <div className="receipt-total-row">
          <span>Payment Method</span>
          <span>{data.paymentMethod}</span>
        </div>
        {!hasUpi && data.amountPaid !== undefined && data.amountPaid > 0 && (
          <div className="receipt-total-row">
            <span>Amount Paid</span>
            <span>{fmt(data.amountPaid)}</span>
          </div>
        )}
        {!hasUpi && data.changeAmount !== undefined && data.changeAmount > 0 && (
          <div className="receipt-total-row">
            <span>Change</span>
            <span>{fmt(data.changeAmount)}</span>
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════
          UPI QR SECTION
          Position: between Payment Method and Thank You
          Shown only when payment method is UPI
          ════════════════════════════════════════════════════ */}
      {hasUpi && (
        <>
          <div className="receipt-divider-dashed" />

          {/* ── PENDING: show QR to scan ── */}
          {!isPaid && (
            <div className="receipt-upi-section">
              <div className="receipt-upi-heading">SCAN TO PAY</div>

              {data.upiQrImage && (
                <div className="receipt-upi-qr-box">
                  <img
                    src={data.upiQrImage}
                    alt="UPI QR"
                    className="receipt-upi-qr"
                  />
                </div>
              )}

              <div className="receipt-upi-field">
                <span className="receipt-upi-field-label">UPI ID</span>
                <span className="receipt-upi-field-value">{data.upiId ?? '—'}</span>
              </div>

              <div className="receipt-upi-field">
                <span className="receipt-upi-field-label">Amount</span>
                <span className="receipt-upi-field-value receipt-upi-amount">{fmt(data.grandTotal)}</span>
              </div>

              {data.upiTransactionRef && (
                <div className="receipt-upi-field">
                  <span className="receipt-upi-field-label">Transaction Ref</span>
                  <span className="receipt-upi-field-value receipt-upi-ref">{data.upiTransactionRef}</span>
                </div>
              )}

              <div className="receipt-upi-field">
                <span className="receipt-upi-field-label">Payment Status</span>
                <span className="receipt-upi-field-value receipt-upi-status-pending">PENDING</span>
              </div>
            </div>
          )}

          {/* ── PAID: show confirmation details ── */}
          {isPaid && (
            <div className="receipt-upi-section">
              <div className="receipt-upi-paid-badge">✔ PAID</div>

              <div className="receipt-upi-field">
                <span className="receipt-upi-field-label">Payment Status</span>
                <span className="receipt-upi-field-value receipt-upi-status-paid">PAID</span>
              </div>

              {data.upiTransactionId && (
                <div className="receipt-upi-field">
                  <span className="receipt-upi-field-label">Transaction ID</span>
                  <span className="receipt-upi-field-value receipt-upi-ref">{data.upiTransactionId}</span>
                </div>
              )}

              {data.upiPaidAt && (
                <div className="receipt-upi-field">
                  <span className="receipt-upi-field-label">Paid At</span>
                  <span className="receipt-upi-field-value">{data.upiPaidAt}</span>
                </div>
              )}

              {data.upiId && (
                <div className="receipt-upi-field">
                  <span className="receipt-upi-field-label">UPI ID</span>
                  <span className="receipt-upi-field-value">{data.upiId}</span>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ── Split Bill ── */}
      {data.splitCount && data.splitCount > 1 && data.perPersonAmount !== undefined && (
        <>
          <div className="receipt-divider-dashed" />
          <div className="receipt-split-row">
            <span>Split ({data.splitCount} persons)</span>
            <span>{fmt(data.perPersonAmount)} / person</span>
          </div>
        </>
      )}

      <div className="receipt-divider-dashed" />

      {/* ── Footer ── */}
      <div className="receipt-footer">
        <div className="receipt-footer-msg">
          {data.footerMessage || 'Thank You! Visit Again.'}
        </div>
        <div className="receipt-footer-sub">Powered by Restaurant POS</div>
      </div>

    </div>
  );
});

Receipt.displayName = 'Receipt';
export default Receipt;
