import { prisma } from '../../../config/database';
import { AppError } from '../../../middleware/errorHandler';
import { upiQrService } from './upi-qr.service';
import { logger } from '../../../utils/logger';
import crypto from 'crypto';

const UPI_EXPIRY_MINUTES = 10;

// Read from env — set these in .env
const MERCHANT_UPI_ID = process.env.MERCHANT_UPI_ID ?? 'restaurant@upi';
const MERCHANT_NAME = process.env.MERCHANT_NAME ?? 'Restaurant POS';
const WEBHOOK_SECRET = process.env.UPI_WEBHOOK_SECRET ?? 'change-me-in-production';

export const paymentService = {
  // ─── Create UPI Payment & QR ────────────────────────────────────────────────
  async createUpiPayment(billId: string) {
    const bill = await prisma.bill.findUnique({
      where: { id: billId },
      include: { order: true, upiPayment: true },
    });
    if (!bill) throw new AppError('Bill not found', 404);
    if (bill.isVoid) throw new AppError('Bill is voided', 400);

    // Return existing pending payment if still valid
    if (bill.upiPayment) {
      const existing = bill.upiPayment;
      if (existing.status === 'PAID') {
        return { upiPayment: existing, alreadyPaid: true };
      }
      if (existing.status === 'PENDING' && existing.expiresAt > new Date()) {
        return { upiPayment: existing, alreadyPaid: false };
      }
      // Mark expired
      await prisma.upiPayment.update({
        where: { id: existing.id },
        data: { status: 'EXPIRED' },
      });
    }

    const amount = Number(bill.totalAmount);
    const expiresAt = new Date(Date.now() + UPI_EXPIRY_MINUTES * 60 * 1000);

    const qr = await upiQrService.generate({
      upiId: MERCHANT_UPI_ID,
      merchantName: MERCHANT_NAME,
      amount,
      billNumber: bill.billNumber,
      orderId: bill.order.orderNumber,
    });

    const upiPayment = await prisma.upiPayment.create({
      data: {
        billId,
        orderId: bill.order.orderNumber,
        amount,
        upiId: MERCHANT_UPI_ID,
        merchantName: MERCHANT_NAME,
        transactionRef: qr.transactionRef,
        qrData: qr.qrData,
        qrImageBase64: qr.qrImageBase64,
        expiresAt,
        status: 'PENDING',
      },
    });

    await this.log(upiPayment.id, 'QR_GENERATED', { amount, transactionRef: qr.transactionRef });
    logger.info(`UPI QR generated for bill ${bill.billNumber} — ref: ${qr.transactionRef}`);

    return { upiPayment, alreadyPaid: false };
  },

  // ─── Get Payment Status ──────────────────────────────────────────────────────
  async getStatus(billId: string) {
    const upiPayment = await prisma.upiPayment.findUnique({ where: { billId } });
    if (!upiPayment) return { status: 'NOT_CREATED' };

    // Auto-expire if past expiry and still pending
    if (upiPayment.status === 'PENDING' && upiPayment.expiresAt < new Date()) {
      await prisma.upiPayment.update({ where: { id: upiPayment.id }, data: { status: 'EXPIRED' } });
      return { status: 'EXPIRED', transactionRef: upiPayment.transactionRef };
    }

    return {
      status: upiPayment.status,
      transactionRef: upiPayment.transactionRef,
      providerTxnId: upiPayment.providerTxnId,
      paidAt: upiPayment.paidAt,
      expiresAt: upiPayment.expiresAt,
      amount: Number(upiPayment.amount),
    };
  },

  // ─── Mark Paid (called by webhook or manual verify) ─────────────────────────
  async markPaid(transactionRef: string, providerTxnId: string, webhookVerified = false) {
    const upiPayment = await prisma.upiPayment.findUnique({ where: { transactionRef } });
    if (!upiPayment) throw new AppError('Payment not found', 404);
    if (upiPayment.status === 'PAID') {
      logger.warn(`Duplicate payment attempt for ref ${transactionRef}`);
      return upiPayment; // idempotent — ignore duplicate webhooks
    }
    if (upiPayment.status === 'EXPIRED') throw new AppError('Payment has expired', 400);

    return prisma.$transaction(async (tx) => {
      const updated = await tx.upiPayment.update({
        where: { id: upiPayment.id },
        data: {
          status: 'PAID',
          providerTxnId,
          paidAt: new Date(),
          webhookVerified,
        },
      });

      // Update bill status to PAID and record UPI payment entry
      await tx.bill.update({
        where: { id: upiPayment.billId },
        data: {
          status: 'PAID',
          paidAmount: upiPayment.amount,
        },
      });

      // Upsert into payments table for reporting
      await tx.payment.create({
        data: {
          billId: upiPayment.billId,
          method: 'UPI',
          amount: upiPayment.amount,
          reference: providerTxnId,
        },
      });

      await this.log(upiPayment.id, 'PAYMENT_CONFIRMED', { providerTxnId, webhookVerified }, tx);
      logger.info(`Payment CONFIRMED — ref: ${transactionRef}, txn: ${providerTxnId}`);
      return updated;
    });
  },

  // ─── Process Webhook ────────────────────────────────────────────────────────
  async processWebhook(provider: string, payload: any, signature: string) {
    // Store raw webhook first (for audit / replay protection)
    const webhook = await prisma.paymentWebhook.create({
      data: { provider, payload, signature, isVerified: false, isProcessed: false },
    });

    // Verify HMAC signature
    const isVerified = this.verifyWebhookSignature(payload, signature);
    if (!isVerified) {
      logger.warn(`Webhook signature mismatch from ${provider}`);
      await prisma.paymentWebhook.update({ where: { id: webhook.id }, data: { isVerified: false } });
      throw new AppError('Invalid webhook signature', 401);
    }

    // Idempotency — skip if already processed for same transactionRef
    const existing = await prisma.paymentWebhook.findFirst({
      where: {
        id: { not: webhook.id },
        isProcessed: true,
      },
    });
    // Check transactionRef match in JS to avoid JSON path type issues
    const isDuplicate = existing &&
      (existing.payload as any)?.transactionRef === payload.transactionRef;
    if (isDuplicate) {
      logger.warn(`Duplicate webhook for ref ${payload.transactionRef} — skipping`);
      await prisma.paymentWebhook.update({ where: { id: webhook.id }, data: { isProcessed: true, processedAt: new Date() } });
      return { duplicate: true };
    }

    const { transactionRef, providerTxnId, status } = payload;
    let upiPaymentId: string | undefined;

    if (status === 'SUCCESS' && transactionRef) {
      const paid = await this.markPaid(transactionRef, providerTxnId, true);
      upiPaymentId = paid.id;
    }

    await prisma.paymentWebhook.update({
      where: { id: webhook.id },
      data: { isVerified: true, isProcessed: true, processedAt: new Date(), upiPaymentId },
    });

    return { processed: true };
  },

  // ─── Cancel Payment ──────────────────────────────────────────────────────────
  async cancelPayment(billId: string) {
    const upiPayment = await prisma.upiPayment.findUnique({ where: { billId } });
    if (!upiPayment) throw new AppError('No UPI payment found', 404);
    if (upiPayment.status === 'PAID') throw new AppError('Cannot cancel a paid payment', 400);

    await prisma.upiPayment.update({ where: { id: upiPayment.id }, data: { status: 'CANCELLED' } });
    await this.log(upiPayment.id, 'PAYMENT_CANCELLED', {});
    return { cancelled: true };
  },

  // ─── Dashboard Stats ─────────────────────────────────────────────────────────
  async getDashboardStats(_branchId?: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [upiStats, cashStats, pendingCount, failedCount] = await Promise.all([
      prisma.upiPayment.aggregate({
        where: { status: 'PAID', paidAt: { gte: today } },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.payment.aggregate({
        where: { method: 'CASH', createdAt: { gte: today } },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.upiPayment.count({ where: { status: 'PENDING' } }),
      prisma.upiPayment.count({
        where: { OR: [{ status: 'FAILED' }, { status: 'EXPIRED' }] },
      }),
    ]);

    return {
      todayUpiTotal: Number(upiStats._sum.amount ?? 0),
      todayUpiCount: upiStats._count,
      todayCashTotal: Number(cashStats._sum.amount ?? 0),
      todayCashCount: cashStats._count,
      pendingPayments: pendingCount,
      failedPayments: failedCount,
      totalCollection:
        Number(upiStats._sum.amount ?? 0) + Number(cashStats._sum.amount ?? 0),
    };
  },

  // ─── Payment Report ──────────────────────────────────────────────────────────
  async getPaymentReport(from: Date, to: Date) {
    return prisma.upiPayment.findMany({
      where: { createdAt: { gte: from, lte: to } },
      include: { bill: { include: { order: { include: { user: true, branch: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  // ─── Helpers ─────────────────────────────────────────────────────────────────
  verifyWebhookSignature(payload: any, signature: string): boolean {
    try {
      const body = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const expected = crypto
        .createHmac('sha256', WEBHOOK_SECRET)
        .update(body)
        .digest('hex');
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  },

  async log(upiPaymentId: string, event: string, details: object, tx?: any) {
    const db = tx ?? prisma;
    await db.paymentLog.create({ data: { upiPaymentId, event, details } });
  },
};
