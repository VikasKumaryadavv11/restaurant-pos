import { useRef, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import Receipt from './Receipt';
import type { ReceiptData } from '../../types/receipt';
import { api } from '../../services/api';

interface PrintModalProps {
  data: ReceiptData;
  billId?: string;
  billNumber?: string;
  orderId?: string;
  onClose: () => void;
  onPaymentConfirmed?: (txnId: string) => void;
}

export default function PrintModal({
  data,
  billId,
  billNumber,
  orderId,
  onClose,
  onPaymentConfirmed,
}: PrintModalProps) {
  const [mode, setMode]               = useState<'thermal' | 'a4'>('thermal');
  const [downloading, setDownloading] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData>(data);
  const receiptRef                    = useRef<HTMLDivElement>(null);
  const pollRef                       = useRef<ReturnType<typeof setInterval> | null>(null);

  const handlePrint = useCallback(() => {
    const cleanup = () => {
      document.documentElement.removeAttribute('data-print-mode');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    document.documentElement.setAttribute('data-print-mode', mode);
    window.print();
  }, [mode]);

  const handleDownloadPdf = useCallback(async () => {
    if (!orderId) {
      toast.error('This bill is not linked to a saved order. Use Print instead.');
      return;
    }
    setDownloading(true);
    try {
      const response = await api.get(`/billing/order/${encodeURIComponent(orderId)}/print`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `bill-${(billNumber || orderId).replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? 'Could not download bill PDF');
    } finally {
      setDownloading(false);
    }
  }, [billNumber, orderId]);

  // ── Silent background polling — updates receipt inside preview when paid ──
  useEffect(() => {
    // Only poll when bill is UPI and still pending
    if (!billId || receiptData.billStatus === 'PAID' || !receiptData.upiQrImage) return;

    pollRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/payments/status/${billId}`);
        const s   = res.data.data;
        if (s.status === 'PAID') {
          clearInterval(pollRef.current!);
          const updated: ReceiptData = {
            ...receiptData,
            billStatus:       'PAID',
            upiTransactionId: s.providerTxnId ?? undefined,
            upiPaidAt:        s.paidAt
              ? new Date(s.paidAt).toLocaleString('en-IN', {
                  day: '2-digit', month: 'short', year: 'numeric',
                  hour: '2-digit', minute: '2-digit', hour12: true,
                })
              : new Date().toLocaleString('en-IN', {
                  day: '2-digit', month: 'short', year: 'numeric',
                  hour: '2-digit', minute: '2-digit', hour12: true,
                }),
            paymentMethod: 'UPI',
          };
          setReceiptData(updated);
          onPaymentConfirmed?.(s.providerTxnId ?? '');
        }
      } catch {
        // network blip — keep polling silently
      }
    }, 3000);

    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billId, receiptData.billStatus, receiptData.upiQrImage]);

  return (
    <>
      {/* ── Print Preview Modal ── */}
      <div className="modal-overlay print-modal-overlay" onClick={onClose}>
        <div className="print-modal-container" onClick={(e) => e.stopPropagation()}>

          {/* Header */}
          <div className="print-modal-header">
            <div className="print-modal-title">🖨️ Print Preview</div>
            <div className="print-modal-controls">
              <button onClick={handleDownloadPdf} className="btn btn-ghost btn-sm" disabled={!orderId || downloading}>
                {downloading ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <div className="print-mode-toggle">
                <button
                  onClick={() => setMode('thermal')}
                  className={`print-mode-btn ${mode === 'thermal' ? 'active' : ''}`}
                >
                  📄 Thermal (80mm)
                </button>
                <button
                  onClick={() => setMode('a4')}
                  className={`print-mode-btn ${mode === 'a4' ? 'active' : ''}`}
                >
                  📋 A4 Invoice
                </button>
              </div>
              <button onClick={handlePrint} className="btn btn-primary btn-sm">
                🖨️ Print
              </button>
              <button onClick={onClose} className="modal-close">✕</button>
            </div>
          </div>

          {/* Preview */}
          <div className="print-preview-area">
            <div className={`print-preview-paper ${mode === 'a4' ? 'print-preview-a4' : 'print-preview-thermal'}`}>
              <Receipt ref={receiptRef} data={receiptData} mode={mode} />
            </div>
          </div>

          {/* Footer — no UPI button, just print controls */}
          <div className="print-modal-footer">
            <span className="print-modal-footer-hint">
              {receiptData.upiQrImage && receiptData.billStatus !== 'PAID'
                ? '⏳ Waiting for UPI payment… receipt will update automatically'
                : mode === 'thermal'
                ? '80mm thermal printer layout — optimized for POS printers'
                : 'A4 invoice layout — suitable for email or filing'}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={onClose} className="btn btn-ghost btn-sm">Close</button>
              <button onClick={handleDownloadPdf} className="btn btn-ghost btn-sm" disabled={!orderId || downloading}>
                {downloading ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <button onClick={handlePrint} className="btn btn-primary btn-sm">
                🖨️ Print Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Receipt clone rendered outside the modal — this is what actually prints.
           Screen: hidden. Print: shown as static block, white page, no overlay. */}
      {createPortal(
        <div className="print-only-receipt" aria-hidden="true">
          <Receipt data={receiptData} mode={mode} />
        </div>,
        document.body
      )}
    </>
  );
}
