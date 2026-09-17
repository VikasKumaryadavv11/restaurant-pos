// ─── Receipt Types ────────────────────────────────────────────────────────────

export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  taxRate?: number;
}

export interface ReceiptData {
  // Restaurant info
  restaurantName: string;
  restaurantAddress?: string;
  restaurantPhone?: string;
  restaurantLogo?: string;
  gstNumber?: string;
  fssaiNumber?: string;
  currencySymbol: string;

  // Order info
  invoiceNumber: string;
  orderNumber: string;
  orderType: string;
  tableNumber?: string;
  customerName?: string;
  waiterName?: string;
  dateTime: string;

  // Items
  items: ReceiptItem[];

  // Totals
  subtotal: number;
  taxAmount: number;
  cgst?: number;
  sgst?: number;
  serviceCharge?: number;
  discount?: number;
  grandTotal: number;

  // Payment
  paymentMethod: string;
  amountPaid?: number;
  changeAmount?: number;

  // UPI QR
  upiQrImage?: string;       // base64 PNG data URL
  upiQrData?: string;        // raw upi:// string
  upiId?: string;
  upiTransactionRef?: string;
  upiTransactionId?: string; // provider txn ID after payment
  upiPaidAt?: string;
  billStatus?: 'PENDING' | 'PAID' | 'VOID' | 'REFUNDED';

  // Footer
  footerMessage?: string;

  // Split
  splitCount?: number;
  perPersonAmount?: number;
}
