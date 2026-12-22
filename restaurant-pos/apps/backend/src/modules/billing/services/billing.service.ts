import { prisma } from '../../../config/database';
import { AppError } from '../../../middleware/errorHandler';
import { generateBillNumber } from '../../../utils/generators';
import { cache } from '../../../config/redis';
import { upiQrService } from '../../payments/services/upi-qr.service';
import Decimal from 'decimal.js';

interface PaymentInput {
  method: 'CASH' | 'CARD' | 'UPI' | 'WALLET';
  amount: number;
  reference?: string;
}

interface CreateBillInput {
  orderId: string;
  couponCode?: string;
  payments: PaymentInput[];
  customDiscount?: number;
  customServiceChargeRate?: number;
  generateUpiQr?: boolean; // if true, skip payments array and generate QR instead
}

export const billingService = {
  async calculateBill(orderId: string, couponCode?: string, customDiscount = 0, customServiceChargeRate?: number) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: { include: { menuItem: true, variant: true, addons: { include: { addon: true } } } },
        branch: { include: { restaurant: { include: { settings: true } } } },
      },
    });
    if (!order) throw new AppError('Order not found', 404);

    const settings = order.branch.restaurant.settings;
    const serviceChargeRate = customServiceChargeRate ?? Number(settings?.serviceCharge ?? 0);

    let subtotal = new Decimal(0);
    let itemTax = new Decimal(0);
    const itemBreakdown = order.items.map((item) => {
      const basePrice = new Decimal(item.unitPrice);
      const addonTotal = item.addons.reduce((sum, a) => sum.plus(new Decimal(a.price).times(a.quantity)), new Decimal(0));
      const itemTotal = basePrice.plus(addonTotal).times(item.quantity);
      subtotal = subtotal.plus(itemTotal);
      itemTax = itemTax.plus(item.taxAmount);
      return { ...item, itemTotal: itemTotal.toNumber() };
    });

    // Coupon discount
    let couponDiscount = new Decimal(0);
    let coupon = null;
    if (couponCode) {
      coupon = await prisma.coupon.findUnique({ where: { code: couponCode, isActive: true } });
      if (!coupon) throw new AppError('Invalid or expired coupon', 400);
      if (coupon.validUntil < new Date()) throw new AppError('Coupon has expired', 400);
      if (coupon.minOrderAmount && subtotal.lessThan(coupon.minOrderAmount)) {
        throw new AppError(`Minimum order amount is ₹${coupon.minOrderAmount}`, 400);
      }
      couponDiscount = coupon.discountType === 'PERCENTAGE'
        ? subtotal.times(coupon.discountValue).dividedBy(100)
        : new Decimal(coupon.discountValue);
      if (coupon.maxDiscount) couponDiscount = Decimal.min(couponDiscount, coupon.maxDiscount);
    }

    const totalDiscount = Decimal.min(subtotal, couponDiscount.plus(customDiscount));
    const discountedSubtotal = subtotal.minus(totalDiscount);
    const serviceCharge = discountedSubtotal.times(serviceChargeRate).dividedBy(100);
    const discountedItemTax = subtotal.isZero() ? new Decimal(0) : itemTax.times(discountedSubtotal).dividedBy(subtotal);
    const cgst = discountedItemTax.dividedBy(2);
    const sgst = discountedItemTax.minus(cgst);
    const totalBeforeRound = discountedSubtotal.plus(serviceCharge).plus(cgst).plus(sgst);
    const roundOff = new Decimal(Math.round(totalBeforeRound.toNumber()) - totalBeforeRound.toNumber());
    const total = totalBeforeRound.plus(roundOff);

    return {
      subtotal: subtotal.toNumber(),
      couponDiscount: couponDiscount.toNumber(),
      customDiscount,
      totalDiscount: totalDiscount.toNumber(),
      serviceCharge: serviceCharge.toNumber(),
      cgst: cgst.toNumber(),
      sgst: sgst.toNumber(),
      roundOff: roundOff.toNumber(),
      totalAmount: total.toNumber(),
      cgstRate: subtotal.isZero() ? 0 : Number(discountedItemTax.times(100).dividedBy(discountedSubtotal.isZero() ? 1 : discountedSubtotal).dividedBy(2)),
      sgstRate: subtotal.isZero() ? 0 : Number(discountedItemTax.times(100).dividedBy(discountedSubtotal.isZero() ? 1 : discountedSubtotal).dividedBy(2)),
      serviceChargeRate,
      coupon,
      itemBreakdown,
    };
  },

  async createBill(input: CreateBillInput) {
    const { orderId, couponCode, payments, customDiscount = 0, customServiceChargeRate, generateUpiQr = false } = input;

    const existingBill = await prisma.bill.findUnique({ where: { orderId } });
    if (existingBill && !existingBill.isVoid) throw new AppError('Bill already exists for this order', 409);

    const calc = await this.calculateBill(orderId, couponCode, customDiscount, customServiceChargeRate);

    // UPI QR flow — bill stays PENDING until payment confirmed via webhook/polling
    if (generateUpiQr) {
      const billNumber = await generateBillNumber();
      const order = await prisma.order.findUnique({ where: { id: orderId }, include: { branch: { include: { restaurant: true } } } });
      if (!order) throw new AppError('Order not found', 404);

      const MERCHANT_UPI_ID = process.env.MERCHANT_UPI_ID ?? 'restaurant@upi';
      const MERCHANT_NAME = process.env.MERCHANT_NAME ?? order.branch.restaurant.name;

      const qr = await upiQrService.generate({
        upiId: MERCHANT_UPI_ID,
        merchantName: MERCHANT_NAME,
        amount: calc.totalAmount,
        billNumber,
        orderId: order.orderNumber,
      });

      const bill = await prisma.$transaction(async (tx) => {
        const newBill = await tx.bill.create({
          data: {
            orderId,
            billNumber,
            subtotal: calc.subtotal,
            cgst: calc.cgst,
            sgst: calc.sgst,
            serviceCharge: calc.serviceCharge,
            discount: calc.totalDiscount,
            roundOff: calc.roundOff,
            totalAmount: calc.totalAmount,
            paidAmount: 0,
            changeAmount: 0,
            status: 'PENDING',
          },
        });

        await tx.upiPayment.create({
          data: {
            billId: newBill.id,
            orderId: order.orderNumber,
            amount: calc.totalAmount,
            upiId: MERCHANT_UPI_ID,
            merchantName: MERCHANT_NAME,
            transactionRef: qr.transactionRef,
            qrData: qr.qrData,
            qrImageBase64: qr.qrImageBase64,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000),
            status: 'PENDING',
          },
        });

        await tx.order.update({ where: { id: orderId }, data: {
          taxAmount: calc.cgst + calc.sgst,
          discountAmount: calc.totalDiscount,
          serviceCharge: calc.serviceCharge,
          roundOff: calc.roundOff,
          totalAmount: calc.totalAmount,
        } });

        if (calc.coupon) {
          await tx.coupon.update({ where: { id: calc.coupon.id }, data: { usedCount: { increment: 1 } } });
          await tx.orderCoupon.create({ data: { orderId, couponId: calc.coupon.id, discountAmount: calc.couponDiscount } });
        }

        return newBill;
      });

      await cache.invalidatePattern('reports:*');
      return { bill, calculation: calc, upiQr: qr };
    }

    // Cash / Card / Wallet flow — immediate payment
    // Auto-fill payment amount to the server-calculated total if not provided or mismatched
    const serverTotal = calc.totalAmount;
    const normalizedPayments = payments.length > 0
      ? payments.map((p, i) =>
          i === 0 && p.amount < serverTotal
            ? { ...p, amount: serverTotal }  // correct any frontend rounding mismatch
            : p
        )
      : [{ method: 'CASH' as const, amount: serverTotal }];

    const paidAmount = normalizedPayments.reduce((sum, p) => sum + p.amount, 0);

    const billNumber = await generateBillNumber();

    const bill = await prisma.$transaction(async (tx) => {
      const newBill = await tx.bill.create({
        data: {
          orderId,
          billNumber,
          subtotal: calc.subtotal,
          cgst: calc.cgst,
          sgst: calc.sgst,
          serviceCharge: calc.serviceCharge,
          discount: calc.totalDiscount,
          roundOff: calc.roundOff,
          totalAmount: calc.totalAmount,
          paidAmount,
          changeAmount: Math.max(0, paidAmount - serverTotal),
          status: 'PAID',
          payments: { create: normalizedPayments },
        },
        include: { payments: true },
      });

      await tx.order.update({ where: { id: orderId }, data: {
        taxAmount: calc.cgst + calc.sgst,
        discountAmount: calc.totalDiscount,
        serviceCharge: calc.serviceCharge,
        roundOff: calc.roundOff,
        totalAmount: calc.totalAmount,
      } });

      if (calc.coupon) {
        await tx.coupon.update({ where: { id: calc.coupon.id }, data: { usedCount: { increment: 1 } } });
        await tx.orderCoupon.create({ data: { orderId, couponId: calc.coupon.id, discountAmount: calc.couponDiscount } });
      }

      // Auto deduct inventory stock
      await this.deductInventory(orderId, tx);

      return newBill;
    });

    await cache.invalidatePattern('reports:*');
    return { bill, calculation: calc };
  },

  async deductInventory(orderId: string, tx: any) {
    const orderItems = await tx.orderItem.findMany({
      where: { orderId },
      include: { menuItem: { include: { recipeItems: true } } },
    });

    for (const item of orderItems) {
      for (const recipe of item.menuItem.recipeItems) {
        const deductQty = new Decimal(recipe.quantity).times(item.quantity);
        const material = await tx.rawMaterial.findUnique({ where: { id: recipe.rawMaterialId } });
        if (!material) continue;

        const newStock = new Decimal(material.currentStock).minus(deductQty);
        await tx.rawMaterial.update({
          where: { id: recipe.rawMaterialId },
          data: { currentStock: newStock.toNumber() },
        });
        await tx.stockMovement.create({
          data: {
            rawMaterialId: recipe.rawMaterialId,
            type: 'OUT',
            quantity: deductQty.toNumber(),
            balanceAfter: newStock.toNumber(),
            reference: `ORDER-${orderId}`,
          },
        });
      }
    }
  },

  async voidBill(billId: string, reason: string) {
    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill) throw new AppError('Bill not found', 404);
    if (bill.isVoid) throw new AppError('Bill is already voided', 400);

    return prisma.bill.update({
      where: { id: billId },
      data: { isVoid: true, voidReason: reason, status: 'VOID' },
    });
  },

  async processRefund(billId: string, amount: number, reason: string) {
    const bill = await prisma.bill.findUnique({ where: { id: billId } });
    if (!bill) throw new AppError('Bill not found', 404);
    if (bill.isVoid) throw new AppError('Cannot refund a voided bill', 400);
    if (amount > Number(bill.totalAmount)) throw new AppError('Refund amount exceeds bill total', 400);

    return prisma.$transaction(async (tx) => {
      const refund = await tx.refund.create({ data: { billId, amount, reason } });
      await tx.bill.update({ where: { id: billId }, data: { status: 'REFUNDED' } });
      await tx.order.update({ where: { id: bill.orderId }, data: { status: 'REFUNDED' } });
      return refund;
    });
  },

  async getBillByOrder(orderId: string) {
    return prisma.bill.findUnique({
      where: { orderId },
      include: {
        payments: true,
        refunds: true,
        upiPayment: true,
        order: {
          include: {
            items: { include: { menuItem: true, variant: true, addons: { include: { addon: true } } } },
            table: { include: { floor: true } },
            customer: true,
            branch: { include: { restaurant: true } },
          },
        },
      },
    });
  },
};
