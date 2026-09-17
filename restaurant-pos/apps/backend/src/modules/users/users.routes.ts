import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

router.get('/', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const { branchId, role, search } = req.query;
  const where: any = { isActive: true };
  if (branchId) where.branchId = branchId;
  if (role) where.role = role;
  if (search) where.OR = [
    { name: { contains: search as string } },
    { email: { contains: search as string } },
  ];
  const users = await prisma.user.findMany({ where, select: { id: true, name: true, email: true, phone: true, role: true, branchId: true, lastLoginAt: true, createdAt: true } });
  res.json({ success: true, data: users });
});

router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true, name: true, email: true, phone: true, role: true, branchId: true, createdAt: true } });
  res.json({ success: true, data: user });
});

router.put('/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ name: z.string().optional(), phone: z.string().optional(), role: z.string().optional(), isActive: z.boolean().optional() });
  const { name, phone, role, isActive } = schema.parse(req.body);
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { name, phone, role: role as any, isActive }, select: { id: true, name: true, email: true, role: true } });
  res.json({ success: true, data: user });
});

router.delete('/:id', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  await prisma.user.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.json({ success: true, message: 'User deactivated' });
});

export default router;
