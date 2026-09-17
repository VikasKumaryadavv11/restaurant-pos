import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'ACCOUNTANT'));

router.get('/categories', async (_req, res) => {
  const categories = await prisma.expenseCategory.findMany({ where: { isActive: true } });
  res.json({ success: true, data: categories });
});

router.post('/categories', async (req, res) => {
  const { name } = z.object({ name: z.string() }).parse(req.body);
  const category = await prisma.expenseCategory.create({ data: { name } });
  res.status(201).json({ success: true, data: category });
});

router.get('/', async (req, res) => {
  const { branchId, startDate, endDate, categoryId } = req.query;
  const where: any = { branchId };
  if (categoryId) where.categoryId = categoryId;
  if (startDate || endDate) {
    where.expenseDate = {};
    if (startDate) where.expenseDate.gte = new Date(startDate as string);
    if (endDate) where.expenseDate.lte = new Date(endDate as string);
  }
  const expenses = await prisma.expense.findMany({ where, include: { category: true }, orderBy: { expenseDate: 'desc' } });
  res.json({ success: true, data: expenses });
});

router.post('/', async (req, res) => {
  const schema = z.object({ branchId: z.string(), categoryId: z.string(), amount: z.number().positive(), description: z.string(), expenseDate: z.string() });
  const data = schema.parse(req.body);
  const expense = await prisma.expense.create({ data: { ...data, expenseDate: new Date(data.expenseDate) } });
  res.status(201).json({ success: true, data: expense });
});

router.delete('/:id', async (req, res) => {
  await prisma.expense.delete({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Expense deleted' });
});

export default router;
