import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { kitchenService } from './services/kitchen.service';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

router.get('/live', async (req, res) => {
  const orders = await kitchenService.getLiveOrders(req.query.branchId as string);
  res.json({ success: true, data: orders });
});

router.patch('/kot/:id/status', authorize('KITCHEN_STAFF', 'MANAGER', 'SUPER_ADMIN', 'OWNER'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['PREPARING', 'READY', 'DELIVERED']) }).parse(req.body);
  const kot = await kitchenService.updateKOTStatus(req.params.id, status);
  res.json({ success: true, data: kot });
});

router.patch('/item/:id/status', authorize('KITCHEN_STAFF', 'MANAGER', 'SUPER_ADMIN', 'OWNER'), async (req, res) => {
  const { status } = z.object({ status: z.enum(['PREPARING', 'READY']) }).parse(req.body);
  const item = await kitchenService.updateItemStatus(req.params.id, status);
  res.json({ success: true, data: item });
});

export default router;
