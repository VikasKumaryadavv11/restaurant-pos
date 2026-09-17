import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';

const router = Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'ACCOUNTANT'));

const purchaseRegisterItemModel = (prisma as any).purchaseRegisterItem;

const uploadDir = path.join(process.cwd(), 'uploads', 'purchases');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const safeName = `${Date.now()}-${Math.round(Math.random() * 100000)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

const purchaseSchema = z.object({
  productName: z.string().min(1),
  category: z.string().min(1),
  supplierName: z.string().min(1),
  purchaseDate: z.string().min(1),
  quantity: z.coerce.number().positive(),
  unit: z.enum(['Kg', 'Litre', 'Packet', 'Piece']),
  pricePerUnit: z.coerce.number().positive(),
  paymentMethod: z.enum(['CASH', 'CARD', 'UPI', 'WALLET', 'SPLIT']),
  notes: z.string().optional(),
});

const safeDateRange = (value?: string | string[]) => {
  if (typeof value !== 'string') return undefined;
  const date = value ? new Date(value) : undefined;
  return Number.isNaN(date?.getTime()) ? undefined : date;
};

const buildWhere = (req: any) => {
  const { search, category, supplierName, startDate, endDate } = req.query;
  const where: Record<string, any> = { branchId: req.user?.branchId };

  if (search) {
    where.OR = [
      { productName: { contains: String(search) } },
      { supplierName: { contains: String(search) } },
      { notes: { contains: String(search) } },
    ];
  }

  if (category) where.category = String(category);
  if (supplierName) where.supplierName = { contains: String(supplierName) };

  if (startDate || endDate) {
    where.purchaseDate = {};
    const start = safeDateRange(startDate);
    const end = safeDateRange(endDate);
    if (start) where.purchaseDate.gte = new Date(start);
    if (end) where.purchaseDate.lte = new Date(end);
  }

  return where;
};

const formatSummary = (value: number | null | undefined) => Number(value ?? 0);

router.get('/', async (req, res) => {
  const purchases = await purchaseRegisterItemModel.findMany({
    where: buildWhere(req),
    orderBy: { purchaseDate: 'desc' },
  });

  res.json({ success: true, data: purchases });
});

router.get('/summary', async (req, res) => {
  const branchId = req.user?.branchId;
  if (!branchId) {
    res.status(400).json({ success: false, message: 'Branch not available on this account' });
    return;
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [todayPurchases, weekPurchases, monthPurchases, totalPurchases, categoryBreakdown] = await Promise.all([
    purchaseRegisterItemModel.findMany({ where: { branchId, purchaseDate: { gte: todayStart } } }),
    purchaseRegisterItemModel.findMany({ where: { branchId, purchaseDate: { gte: weekStart } } }),
    purchaseRegisterItemModel.findMany({ where: { branchId, purchaseDate: { gte: monthStart } } }),
    purchaseRegisterItemModel.count({ where: { branchId } }),
    purchaseRegisterItemModel.groupBy({ by: ['category'], where: { branchId }, _sum: { totalAmount: true } }),
  ]);

  const summary = {
    todayPurchaseCost: formatSummary(todayPurchases.reduce((sum: number, item: any) => sum + Number(item.totalAmount), 0)),
    weeklyPurchaseCost: formatSummary(weekPurchases.reduce((sum: number, item: any) => sum + Number(item.totalAmount), 0)),
    monthlyPurchaseCost: formatSummary(monthPurchases.reduce((sum: number, item: any) => sum + Number(item.totalAmount), 0)),
    totalPurchases: totalPurchases,
    categoryWiseExpense: categoryBreakdown.map((entry: any) => ({
      category: entry.category,
      total: formatSummary(entry._sum.totalAmount),
    })),
  };

  res.json({ success: true, data: summary });
});

router.post('/', upload.fields([
  { name: 'productImage', maxCount: 1 },
  { name: 'billImage', maxCount: 1 },
]), async (req, res) => {
  const parsed = purchaseSchema.parse(req.body);
  const branchId = req.user?.branchId;

  if (!branchId) {
    res.status(400).json({ success: false, message: 'Branch not available on this account' });
    return;
  }

  const productImage = req.files && 'productImage' in req.files && req.files.productImage?.[0]
    ? `/uploads/purchases/${req.files.productImage[0].filename}`
    : null;

  const billImage = req.files && 'billImage' in req.files && req.files.billImage?.[0]
    ? `/uploads/purchases/${req.files.billImage[0].filename}`
    : null;

  const totalAmount = Number(parsed.quantity) * Number(parsed.pricePerUnit);

  const purchase = await purchaseRegisterItemModel.create({
    data: {
      branchId,
      productName: parsed.productName,
      category: parsed.category,
      supplierName: parsed.supplierName,
      purchaseDate: new Date(parsed.purchaseDate),
      quantity: parsed.quantity,
      unit: parsed.unit,
      pricePerUnit: parsed.pricePerUnit,
      totalAmount,
      paymentMethod: parsed.paymentMethod,
      notes: parsed.notes,
      productImage: productImage ?? undefined,
      billImage: billImage ?? undefined,
    },
  });

  res.status(201).json({ success: true, data: purchase });
});

router.put('/:id', upload.fields([
  { name: 'productImage', maxCount: 1 },
  { name: 'billImage', maxCount: 1 },
]), async (req, res) => {
  const parsed = purchaseSchema.parse(req.body);
  const existing = await purchaseRegisterItemModel.findUnique({ where: { id: req.params.id } });

  if (!existing) {
    res.status(404).json({ success: false, message: 'Purchase not found' });
    return;
  }

  const productImage = req.files && 'productImage' in req.files && req.files.productImage?.[0]
    ? `/uploads/purchases/${req.files.productImage[0].filename}`
    : existing.productImage ?? undefined;

  const billImage = req.files && 'billImage' in req.files && req.files.billImage?.[0]
    ? `/uploads/purchases/${req.files.billImage[0].filename}`
    : existing.billImage ?? undefined;

  const totalAmount = Number(parsed.quantity) * Number(parsed.pricePerUnit);

  const purchase = await purchaseRegisterItemModel.update({
    where: { id: req.params.id },
    data: {
      productName: parsed.productName,
      category: parsed.category,
      supplierName: parsed.supplierName,
      purchaseDate: new Date(parsed.purchaseDate),
      quantity: parsed.quantity,
      unit: parsed.unit,
      pricePerUnit: parsed.pricePerUnit,
      totalAmount,
      paymentMethod: parsed.paymentMethod,
      notes: parsed.notes,
      productImage,
      billImage,
    },
  });

  res.json({ success: true, data: purchase });
});

router.delete('/:id', async (req, res) => {
  await purchaseRegisterItemModel.delete({ where: { id: req.params.id } });
  res.json({ success: true, message: 'Purchase deleted successfully' });
});

export default router;
