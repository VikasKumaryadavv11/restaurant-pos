import { Request, Response } from 'express';
import { paymentService } from '../services/payment.service';
import { z } from 'zod';

export const paymentController = {
  // POST /payments/create
  async create(req: Request, res: Response) {
    const { billId } = z.object({ billId: z.string() }).parse(req.body);
    const result = await paymentService.createUpiPayment(billId);
    res.status(201).json({ success: true, data: result });
  },

  // GET /payments/status/:billId
  async status(req: Request, res: Response) {
    const result = await paymentService.getStatus(req.params.billId);
    res.json({ success: true, data: result });
  },

  // POST /payments/webhook
  async webhook(req: Request, res: Response) {
    const signature = (req.headers['x-webhook-signature'] as string) ?? '';
    const result = await paymentService.processWebhook('UPI', req.body, signature);
    res.json({ success: true, data: result });
  },

  // POST /payments/cancel
  async cancel(req: Request, res: Response) {
    const { billId } = z.object({ billId: z.string() }).parse(req.body);
    const result = await paymentService.cancelPayment(billId);
    res.json({ success: true, data: result });
  },

  // POST /payments/verify  — manual cashier verification (dev/fallback)
  async manualVerify(req: Request, res: Response) {
    const { transactionRef, providerTxnId } = z
      .object({ transactionRef: z.string(), providerTxnId: z.string() })
      .parse(req.body);
    const result = await paymentService.markPaid(transactionRef, providerTxnId, false);
    res.json({ success: true, data: result });
  },

  // GET /payments/dashboard
  async dashboard(req: Request, res: Response) {
    const stats = await paymentService.getDashboardStats();
    res.json({ success: true, data: stats });
  },

  // GET /payments/report?from=&to=
  async report(req: Request, res: Response) {
    const { from, to } = z
      .object({ from: z.string(), to: z.string() })
      .parse(req.query);
    const data = await paymentService.getPaymentReport(new Date(from), new Date(to));
    res.json({ success: true, data });
  },
};
