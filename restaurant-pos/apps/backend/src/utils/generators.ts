import { prisma } from '../config/database';

const pad = (n: number, width: number) => String(n).padStart(width, '0');
const datePart = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');

export async function generateOrderNumber(): Promise<string> {
  const count = await prisma.order.count();
  return `ORD-${datePart()}-${pad(count + 1, 4)}`;
}

export async function generateKOTNumber(): Promise<string> {
  const count = await prisma.kOT.count();
  return `KOT-${datePart()}-${pad(count + 1, 4)}`;
}

export async function generateBillNumber(): Promise<string> {
  const count = await prisma.bill.count();
  return `BILL-${datePart()}-${pad(count + 1, 4)}`;
}

export async function generatePONumber(): Promise<string> {
  const count = await prisma.purchaseOrder.count();
  return `PO-${datePart()}-${pad(count + 1, 4)}`;
}
