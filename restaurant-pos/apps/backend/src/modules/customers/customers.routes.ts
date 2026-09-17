import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res) => {
  const { search, page = 1, limit = 20 } = req.query;
  const where: any = { isActive: true };
  if (search) where.OR = [
    { name: { contains: search as string } },
    { phone: { contains: search as string } },
    { email: { contains: search as string } },
  ];
  const [customers, total] = await Promise.all([
    prisma.customer.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (Number(page) - 1) * Number(limit), take: Number(limit) }),
    prisma.customer.count({ where }),
  ]);
  res.json({ success: true, data: { customers, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) } });
});

router.get('/:id', async (req, res) => {
  const customer = await prisma.customer.findUnique({ where: { id: req.params.id }, include: { orders: { take: 10, orderBy: { createdAt: 'desc' } }, feedbacks: true } });
  res.json({ success: true, data: customer });
});

router.post('/', async (req, res) => {
  const schema = z.object({ name: z.string(), phone: z.string(), email: z.string().email().optional(), address: z.string().optional() });
  const customer = await prisma.customer.create({ data: schema.parse(req.body) });
  res.status(201).json({ success: true, data: customer });
});

router.put('/:id', async (req, res) => {
  const customer = await prisma.customer.update({ where: { id: req.params.id }, data: req.body });
  res.json({ success: true, data: customer });
});

router.delete('/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  await prisma.customer.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.json({ success: true, message: 'Customer deactivated' });
});

router.post('/:id/feedback', async (req, res) => {
  const schema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().optional(), orderId: z.string().optional() });
  const feedback = await prisma.feedback.create({ data: { customerId: req.params.id, ...schema.parse(req.body) } });
  res.status(201).json({ success: true, data: feedback });
});

export default router;
