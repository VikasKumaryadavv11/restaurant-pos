import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

export interface UpiQrOptions {
  upiId: string;
  merchantName: string;
  amount: number;
  billNumber: string;
  orderId: string;
  transactionRef?: string;
}

export interface UpiQrResult {
  qrData: string;
  qrImageBase64: string;
  transactionRef: string;
}

/**
 * Builds a BharatQR / UPI deep-link per NPCI spec:
 * upi://pay?pa=<VPA>&pn=<name>&am=<amount>&tn=<note>&tr=<ref>
 */
function buildUpiString(opts: UpiQrOptions, txnRef: string): string {
  const params = new URLSearchParams({
    pa: opts.upiId,
    pn: opts.merchantName,
    am: opts.amount.toFixed(2),
    cu: 'INR',
    tn: `Bill ${opts.billNumber}`,
    tr: txnRef,
  });
  return `upi://pay?${params.toString()}`;
}

export const upiQrService = {
  async generate(opts: UpiQrOptions): Promise<UpiQrResult> {
    const transactionRef =
      opts.transactionRef ??
      `TXN-${uuidv4().replace(/-/g, '').toUpperCase().slice(0, 16)}`;

    const qrData = buildUpiString(opts, transactionRef);

    // High error-correction so QR scans reliably when printed small on thermal paper
    const qrImageBase64 = await QRCode.toDataURL(qrData, {
      errorCorrectionLevel: 'H',
      type: 'image/png',
      width: 300,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    });

    return { qrData, qrImageBase64, transactionRef };
  },
};
