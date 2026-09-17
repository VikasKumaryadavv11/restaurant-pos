import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import type { ReceiptData, ReceiptItem } from '../types/receipt';

interface RestaurantInfo {
  name: string;
  address?: string;
  phone?: string;
  logo?: string;
  gstNumber?: string;
  fssaiNumber?: string;
}

interface SettingsInfo {
  cgstRate?: number;
  sgstRate?: number;
  serviceCharge?: number;
  currencySymbol?: string;
  receiptFooter?: string;
}

// ── Build ReceiptData from a POS cart ────────────────────────────────────────
export interface POSReceiptInput {
  orderNumber: string;
  orderType: string;
  tableNumber?: string;
  waiterName?: string;
  items: { name: string; quantity: number; basePrice: number; taxRate: number }[];
  subtotal: number;
  taxAmount: number;
  serviceChargeAmount: number;
  discount: number;
  total: number;
  paymentMethod: string;
  amountPaid?: number;
  splitCount?: number;
}

// ── Build ReceiptData from an Order (Orders page) ────────────────────────────
export interface OrderReceiptInput {
  orderNumber: string;
  orderType: string;
  tableNumber?: string;
  customerName?: string;
  waiterName?: string;
  createdAt: string;
  items: { name: string; quantity: number; unitPrice: number; totalPrice: number }[];
  subtotal?: number;
  taxAmount?: number;
  totalAmount: number;
  paymentMethod?: string;
}

function generateInvoiceNumber(orderNumber: string): string {
  const date = new Date();
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `INV-${yy}${mm}${dd}-${orderNumber}`;
}

export function usePrint() {
  const { data: restaurant } = useQuery<RestaurantInfo>({
    queryKey: ['restaurant-info'],
    queryFn: async () => (await api.get('/settings/restaurant')).data.data,
    staleTime: 5 * 60 * 1000,
  });

  const { data: settings } = useQuery<SettingsInfo>({
    queryKey: ['settings', (restaurant as any)?.id],
    queryFn: async () => (await api.get(`/settings/${(restaurant as any).id}`)).data.data,
    enabled: !!(restaurant as any)?.id,
    staleTime: 5 * 60 * 1000,
  });

  const sym = settings?.currencySymbol || '₹';

  function buildFromPOS(input: POSReceiptInput): ReceiptData {
    const cgstRate = Number(settings?.cgstRate ?? 9);
    const sgstRate = Number(settings?.sgstRate ?? 9);
    const totalGstRate = cgstRate + sgstRate;
    const cgst = totalGstRate > 0 ? (input.taxAmount * cgstRate) / totalGstRate : 0;
    const sgst = totalGstRate > 0 ? (input.taxAmount * sgstRate) / totalGstRate : 0;

    const items: ReceiptItem[] = input.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: Number(i.basePrice),
      totalPrice: Number(i.basePrice) * i.quantity,
      taxRate: Number(i.taxRate),
    }));

    const perPersonAmount =
      input.splitCount && input.splitCount > 1
        ? input.total / input.splitCount
        : undefined;

    return {
      restaurantName: restaurant?.name || 'Restaurant POS',
      restaurantAddress: restaurant?.address,
      restaurantPhone: restaurant?.phone,
      restaurantLogo: restaurant?.logo,
      gstNumber: restaurant?.gstNumber,
      fssaiNumber: restaurant?.fssaiNumber,
      currencySymbol: sym,
      invoiceNumber: generateInvoiceNumber(input.orderNumber),
      orderNumber: input.orderNumber,
      orderType: input.orderType,
      tableNumber: input.tableNumber,
      waiterName: input.waiterName,
      dateTime: new Date().toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      }),
      items,
      subtotal: input.subtotal,
      taxAmount: input.taxAmount,
      cgst: cgst > 0 ? cgst : undefined,
      sgst: sgst > 0 ? sgst : undefined,
      serviceCharge: input.serviceChargeAmount > 0 ? input.serviceChargeAmount : undefined,
      discount: input.discount > 0 ? input.discount : undefined,
      grandTotal: input.total,
      paymentMethod: input.paymentMethod,
      amountPaid: input.amountPaid,
      changeAmount:
        input.amountPaid && input.amountPaid > input.total
          ? input.amountPaid - input.total
          : undefined,
      footerMessage: settings?.receiptFooter || 'Thank You! Visit Again.',
      splitCount: input.splitCount,
      perPersonAmount,
    };
  }

  function buildFromOrder(input: OrderReceiptInput): ReceiptData {
    const cgstRate = Number(settings?.cgstRate ?? 9);
    const sgstRate = Number(settings?.sgstRate ?? 9);
    const totalGstRate = cgstRate + sgstRate;
    const taxAmt = input.taxAmount ?? 0;
    const cgst = totalGstRate > 0 ? (taxAmt * cgstRate) / totalGstRate : 0;
    const sgst = totalGstRate > 0 ? (taxAmt * sgstRate) / totalGstRate : 0;

    const items: ReceiptItem[] = input.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      totalPrice: Number(i.totalPrice),
    }));

    return {
      restaurantName: restaurant?.name || 'Restaurant POS',
      restaurantAddress: restaurant?.address,
      restaurantPhone: restaurant?.phone,
      restaurantLogo: restaurant?.logo,
      gstNumber: restaurant?.gstNumber,
      fssaiNumber: restaurant?.fssaiNumber,
      currencySymbol: sym,
      invoiceNumber: generateInvoiceNumber(input.orderNumber),
      orderNumber: input.orderNumber,
      orderType: input.orderType,
      tableNumber: input.tableNumber,
      customerName: input.customerName,
      waiterName: input.waiterName,
      dateTime: new Date(input.createdAt).toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      }),
      items,
      subtotal: input.subtotal ?? (input.totalAmount - taxAmt),
      taxAmount: taxAmt,
      cgst: cgst > 0 ? cgst : undefined,
      sgst: sgst > 0 ? sgst : undefined,
      grandTotal: Number(input.totalAmount),
      paymentMethod: input.paymentMethod || 'CASH',
      footerMessage: settings?.receiptFooter || 'Thank You! Visit Again.',
    };
  }

  return { buildFromPOS, buildFromOrder };
}
