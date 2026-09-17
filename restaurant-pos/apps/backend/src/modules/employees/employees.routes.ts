import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'));

router.get('/', async (req, res) => {
  const employees = await prisma.employee.findMany({
    where: { branchId: req.query.branchId as string, isActive: true },
    include: { user: { select: { name: true, email: true, phone: true, role: true } } },
  });
  res.json({ success: true, data: employees });
});

router.post('/', async (req, res) => {
  const schema = z.object({ userId: z.string(), branchId: z.string(), employeeCode: z.string(), designation: z.string(), department: z.string(), salary: z.number().positive(), joinedAt: z.string() });
  const data = schema.parse(req.body);
  const employee = await prisma.employee.create({ data: { ...data, joinedAt: new Date(data.joinedAt) } });
  res.status(201).json({ success: true, data: employee });
});

router.put('/:id', async (req, res) => {
  const schema = z.object({ designation: z.string().optional(), department: z.string().optional(), salary: z.coerce.number().optional() });
  const employee = await prisma.employee.update({ where: { id: req.params.id }, data: schema.parse(req.body) });
  res.json({ success: true, data: employee });
});

router.delete('/:id', async (req, res) => {
  await prisma.employee.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.json({ success: true, message: 'Employee deactivated' });
});

router.post('/:id/attendance', async (req, res) => {
  const schema = z.object({ date: z.string(), checkIn: z.string().optional(), checkOut: z.string().optional(), status: z.string().optional() });
  const data = schema.parse(req.body);
  const attendance = await prisma.attendance.upsert({
    where: { employeeId_date: { employeeId: req.params.id, date: new Date(data.date) } },
    update: { checkIn: data.checkIn ? new Date(data.checkIn) : undefined, checkOut: data.checkOut ? new Date(data.checkOut) : undefined, status: data.status },
    create: { employeeId: req.params.id, date: new Date(data.date), checkIn: data.checkIn ? new Date(data.checkIn) : undefined, status: data.status ?? 'PRESENT' },
  });
  res.json({ success: true, data: attendance });
});

router.get('/:id/attendance', async (req, res) => {
  const { month, year } = req.query;
  const start = new Date(Number(year), Number(month) - 1, 1);
  const end = new Date(Number(year), Number(month), 1);
  const records = await prisma.attendance.findMany({ where: { employeeId: req.params.id, date: { gte: start, lt: end } }, orderBy: { date: 'asc' } });
  res.json({ success: true, data: records });
});

export default router;
