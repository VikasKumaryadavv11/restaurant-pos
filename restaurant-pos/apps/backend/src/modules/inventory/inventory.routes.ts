import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { inventoryService } from './services/inventory.service';
import { prisma } from '../../config/database';
import { z } from 'zod';

const router = Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'ACCOUNTANT'));

// Raw Materials
router.get('/materials', async (_req, res) => {
  const materials = await prisma.rawMaterial.findMany({ where: { isActive: true }, include: { supplier: true } });
  res.json({ success: true, data: materials });
});

router.post('/materials', async (req, res) => {
  const schema = z.object({ name: z.string(), unit: z.string(), minStock: z.number(), costPerUnit: z.number(), supplierId: z.string().optional() });
  const data = schema.parse(req.body);
  const material = await prisma.rawMaterial.create({ data });
  res.status(201).json({ success: true, data: material });
});

// Stock Adjustment
router.post('/stock/adjust', async (req, res) => {
  const schema = z.object({
    rawMaterialId: z.string(),
    type: z.enum(['IN', 'OUT', 'WASTAGE', 'ADJUSTMENT']),
    quantity: z.number().positive(),
    notes: z.string().optional(),
  });
  const { rawMaterialId, type, quantity, notes } = schema.parse(req.body);
  const result = await inventoryService.adjustStock(rawMaterialId, type, quantity, notes);
  res.json({ success: true, data: result });
});

// Low Stock
router.get('/stock/low', async (_req, res) => {
  const items = await inventoryService.getLowStockItems();
  res.json({ success: true, data: items });
});

// Stock Report
router.get('/stock/report', async (req, res) => {
  const { rawMaterialId, startDate, endDate } = req.query;
  const report = await inventoryService.getStockReport(
    rawMaterialId as string,
    startDate ? new Date(startDate as string) : undefined,
    endDate ? new Date(endDate as string) : undefined
  );
  res.json({ success: true, data: report });
});

// Suppliers
router.get('/suppliers', async (_req, res) => {
  const suppliers = await prisma.supplier.findMany({ where: { isActive: true } });
  res.json({ success: true, data: suppliers });
});

router.post('/suppliers', async (req, res) => {
  const schema = z.object({ name: z.string(), phone: z.string(), email: z.string().email().optional(), address: z.string().optional(), gstNumber: z.string().optional() });
  const supplier = await prisma.supplier.create({ data: schema.parse(req.body) });
  res.status(201).json({ success: true, data: supplier });
});

// Purchase Orders
router.get('/purchase-orders', async (_req, res) => {
  const pos = await prisma.purchaseOrder.findMany({ include: { supplier: true, items: { include: { rawMaterial: true } } }, orderBy: { createdAt: 'desc' } });
  res.json({ success: true, data: pos });
});

router.post('/purchase-orders', async (req, res) => {
  const schema = z.object({
    supplierId: z.string(),
    items: z.array(z.object({ rawMaterialId: z.string(), quantity: z.number().positive(), unitCost: z.number().positive() })),
    notes: z.string().optional(),
  });
  const { supplierId, items, notes } = schema.parse(req.body);
  const totalAmount = items.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);
  const poNumber = `PO-${Date.now()}`;
  const po = await prisma.purchaseOrder.create({
    data: { supplierId, poNumber, totalAmount, notes, items: { create: items.map((i) => ({ ...i, totalCost: i.quantity * i.unitCost })) } },
    include: { items: true },
  });
  res.status(201).json({ success: true, data: po });
});

router.post('/purchase-orders/:id/receive', async (req, res) => {
  const po = await inventoryService.receivePurchaseOrder(req.params.id);
  res.json({ success: true, message: 'Purchase order received', data: po });
});

export default router;
