import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { orderService } from './services/orders.service';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

const orderItemSchema = z.object({
  menuItemId: z.string(),
  variantId: z.string().optional(),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
  addons: z.array(z.object({ addonId: z.string(), quantity: z.number().int().positive() })).optional(),
});

const createOrderSchema = z.object({
  branchId: z.string(),
  tableId: z.string().optional(),
  customerId: z.string().optional(),
  type: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'ONLINE', 'QR']),
  guestCount: z.number().int().positive().optional(),
  notes: z.string().optional(),
  items: z.array(orderItemSchema).min(1),
});

router.get('/', async (req, res) => {
  const { branchId, status, type, date, page, limit } = req.query;
  const result = await orderService.getOrders(branchId as string, {
    status: status as string,
    type: type as string,
    date: date as string,
    page: Number(page ?? 1),
    limit: Number(limit ?? 20),
  });
  res.json({ success: true, data: result });
});

router.post('/', async (req, res) => {
  const input = createOrderSchema.parse(req.body);
  const order = await orderService.create({ ...input, userId: req.user!.userId });
  res.status(201).json({ success: true, message: 'Order created', data: order });
});

router.get('/:id', async (req, res) => {
  const order = await import('../../config/database').then(({ prisma }) =>
    prisma.order.findUnique({
      where: { id: req.params.id },
      include: { items: { include: { menuItem: true, variant: true, addons: { include: { addon: true } } } }, table: true, customer: true, kots: true, bill: true },
    })
  );
  res.json({ success: true, data: order });
});

router.patch('/:id/status', async (req, res) => {
  const { status } = z.object({ status: z.string() }).parse(req.body);
  const order = await orderService.updateStatus(req.params.id, status);
  res.json({ success: true, data: order });
});

router.post('/:id/transfer-table', async (req, res) => {
  const { tableId } = z.object({ tableId: z.string() }).parse(req.body);
  const order = await orderService.transferTable(req.params.id, tableId);
  res.json({ success: true, data: order });
});

router.post('/:id/items', async (req, res) => {
  const { items } = z.object({ items: z.array(orderItemSchema).min(1) }).parse(req.body);
  const order = await orderService.addItems(req.params.id, items, req.user!.userId);
  res.json({ success: true, data: order });
});

export default router;
