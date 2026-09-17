import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);

// Reservations — MUST be defined before /:id routes to avoid param collision
router.get('/reservations', async (req, res) => {
  const reservations = await prisma.reservation.findMany({
    where: { table: { floor: { branchId: req.query.branchId as string } }, isCancelled: false },
    include: { table: true, customer: true },
    orderBy: { reservedAt: 'asc' },
  });
  res.json({ success: true, data: reservations });
});

router.post('/reservations', async (req, res) => {
  const schema = z.object({ tableId: z.string(), guestName: z.string(), guestPhone: z.string(), guestCount: z.number().int().positive(), reservedAt: z.string(), notes: z.string().optional(), customerId: z.string().optional() });
  const data = schema.parse(req.body);
  const reservation = await prisma.reservation.create({ data: { ...data, reservedAt: new Date(data.reservedAt) } });
  res.status(201).json({ success: true, data: reservation });
});

// Floors
router.get('/floors', async (req, res) => {
  const floors = await prisma.floor.findMany({ where: { branchId: req.query.branchId as string, isActive: true }, include: { tables: true } });
  res.json({ success: true, data: floors });
});

router.post('/floors', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ branchId: z.string(), name: z.string(), sortOrder: z.number().optional() });
  const floor = await prisma.floor.create({ data: schema.parse(req.body) });
  res.status(201).json({ success: true, data: floor });
});

// Tables
router.get('/', async (req, res) => {
  const { branchId, status } = req.query;
  const where: any = { floor: { branchId }, isActive: true };
  if (status) where.status = status;
  const tables = await prisma.table.findMany({ where, include: { floor: true } });
  res.json({ success: true, data: tables });
});

router.post('/', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ floorId: z.string(), number: z.string(), capacity: z.number().int().positive() });
  const table = await prisma.table.create({ data: schema.parse(req.body) });
  res.status(201).json({ success: true, data: table });
});

router.put('/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ number: z.string().optional(), capacity: z.number().int().positive().optional(), floorId: z.string().optional() });
  const table = await prisma.table.update({ where: { id: req.params.id }, data: schema.parse(req.body) });
  res.json({ success: true, data: table });
});

router.delete('/:id', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  await prisma.table.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.json({ success: true, message: 'Table removed' });
});

router.patch('/:id/status', async (req, res) => {
  const { status } = z.object({ status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING']) }).parse(req.body);
  const table = await prisma.table.update({ where: { id: req.params.id }, data: { status } });
  res.json({ success: true, data: table });
});

// Reservations moved to top — removed from here

export default router;
