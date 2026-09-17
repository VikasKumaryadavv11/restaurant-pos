import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

router.get('/', async (_req, res) => {
  const branches = await prisma.branch.findMany({ where: { isActive: true }, include: { restaurant: true } });
  res.json({ success: true, data: branches });
});

router.post('/', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  const schema = z.object({ restaurantId: z.string(), name: z.string(), address: z.string(), phone: z.string(), email: z.string().email().optional() });
  const branch = await prisma.branch.create({ data: schema.parse(req.body) });
  res.status(201).json({ success: true, data: branch });
});

router.put('/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const branch = await prisma.branch.update({ where: { id: req.params.id }, data: req.body });
  res.json({ success: true, data: branch });
});

export default router;
