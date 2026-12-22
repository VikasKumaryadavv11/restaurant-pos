import { Request, Response } from 'express';
import { billingService } from '../services/billing.service';
import { pdfService } from '../../../services/pdf.service';
import { z } from 'zod';

const createBillSchema = z.object({
  orderId: z.string(),
  couponCode: z.string().optional(),
  customDiscount: z.number().min(0).optional(),
  customServiceChargeRate: z.number().min(0).max(20).optional(),
  generateUpiQr: z.boolean().optional(),
  payments: z.array(z.object({
    method: z.enum(['CASH', 'CARD', 'UPI', 'WALLET']),
    amount: z.number().min(0), // 0 means server will auto-fill from calculated total
    reference: z.string().optional(),
  })).optional().default([]),
});

export const billingController = {
  async preview(req: Request, res: Response) {
    const { orderId, couponCode, customDiscount } = req.query;
    const calc = await billingService.calculateBill(
      orderId as string,
      couponCode as string | undefined,
      Number(customDiscount ?? 0)
    );
    res.json({ success: true, data: calc });
  },

  async create(req: Request, res: Response) {
    const input = createBillSchema.parse(req.body);
    const result = await billingService.createBill(input);

    // Build the bill object the frontend needs.
    // For UPI orders, attach upiPayment directly from the QR result
    // so we never depend on a second DB round-trip that could race.
    const bill = (result as any).upiQr
      ? {
          ...(result.bill as any),
          upiPayment: {
            qrImageBase64:  (result as any).upiQr.qrImageBase64,
            qrData:         (result as any).upiQr.qrData,
            upiId:          process.env.MERCHANT_UPI_ID ?? 'restaurant@upi',
            transactionRef: (result as any).upiQr.transactionRef,
            status:         'PENDING',
            providerTxnId:  null,
            paidAt:         null,
          },
        }
      : result.bill;

    res.status(201).json({
      success: true,
      message: 'Bill created successfully',
      data: { ...result, bill },
    });
  },

  async getByOrder(req: Request, res: Response) {
    const bill = await billingService.getBillByOrder(req.params.orderId);
    res.json({ success: true, data: bill });
  },

  async printBill(req: Request, res: Response) {
    const bill = await billingService.getBillByOrder(req.params.orderId);
    if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

    const pdf = await pdfService.generateBillPDF(bill);
    await import('../../../config/database').then(({ prisma }) =>
      prisma.bill.update({ where: { id: bill.id }, data: { printCount: { increment: 1 } } })
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=bill-${bill.billNumber}.pdf`);
    res.send(pdf);
  },

  async voidBill(req: Request, res: Response) {
    const { reason } = z.object({ reason: z.string().min(1) }).parse(req.body);
    const bill = await billingService.voidBill(req.params.id, reason);
    res.json({ success: true, message: 'Bill voided', data: bill });
  },

  async refund(req: Request, res: Response) {
    const { amount, reason } = z.object({ amount: z.number().positive(), reason: z.string().min(1) }).parse(req.body);
    const refund = await billingService.processRefund(req.params.id, amount, reason);
    res.json({ success: true, message: 'Refund processed', data: refund });
  },
};
