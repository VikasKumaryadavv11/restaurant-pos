import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { cache } from '../../config/redis';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();
const multipartBoolean = z.preprocess((value) => typeof value === 'string' ? value === 'true' : value, z.boolean()).optional();

// Multer setup for image uploads
const uploadDir = path.join(process.cwd(), 'uploads', 'menu');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `menu-${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files allowed'));
  },
});

// ── Public menu (for QR orders / POS) ────────────────────────────────────────
router.get('/public', async (_req, res) => {
  const cached = await cache.get('menu:public');
  if (cached) {
    res.json({ success: true, data: cached });
    return;
  }

  const categories = await prisma.category.findMany({
    where: { isActive: true },
    include: {
      subCategories: { where: { isActive: true } },
      menuItems: {
        where: { isAvailable: true },
        include: { variants: { where: { isActive: true } }, addons: { where: { isActive: true } } },
        orderBy: { sortOrder: 'asc' },
      },
    },
    orderBy: { sortOrder: 'asc' },
  });

  await cache.set('menu:public', categories, 300);
  res.json({ success: true, data: categories });
});

router.use(authenticate);

// ── Categories ────────────────────────────────────────────────────────────────
router.get('/categories', async (_req, res) => {
  const data = await prisma.category.findMany({
    where: { isActive: true },
    include: { subCategories: { where: { isActive: true } } },
    orderBy: { sortOrder: 'asc' },
  });
  res.json({ success: true, data });
});

router.post('/categories', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ name: z.string(), description: z.string().optional(), sortOrder: z.number().optional() });
  const data = await prisma.category.create({ data: schema.parse(req.body) });
  await cache.del('menu:public');
  res.status(201).json({ success: true, data });
});

router.put('/categories/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const data = await prisma.category.update({ where: { id: req.params.id }, data: req.body });
  await cache.del('menu:public');
  res.json({ success: true, data });
});

router.delete('/categories/:id', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  await prisma.category.update({ where: { id: req.params.id }, data: { isActive: false } });
  await cache.del('menu:public');
  res.json({ success: true, message: 'Category deactivated' });
});

// ── Menu Items ────────────────────────────────────────────────────────────────
router.get('/items', async (req, res) => {
  const { categoryId, search, available } = req.query;
  const where: Record<string, unknown> = {};
  if (categoryId) where.categoryId = categoryId;
  if (available !== undefined) where.isAvailable = available === 'true';
  if (search) where.name = { contains: search as string };

  const items = await prisma.menuItem.findMany({
    where,
    include: { category: true, subCategory: true, variants: true, addons: true },
    orderBy: { sortOrder: 'asc' },
  });
  res.json({ success: true, data: items });
});

// GET single item
router.get('/items/:id', async (req, res) => {
  const item = await prisma.menuItem.findUnique({
    where: { id: req.params.id },
    include: { category: true, variants: true, addons: true },
  });
  if (!item) {
    res.status(404).json({ success: false, message: 'Item not found' });
    return;
  }
  res.json({ success: true, data: item });
});

// POST create item (with optional image)
router.post(
  '/items',
  authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'),
  upload.single('image'),
  async (req, res) => {
    const schema = z.object({
      categoryId: z.string(),
      subCategoryId: z.string().optional(),
      name: z.string().min(1),
      description: z.string().optional(),
      basePrice: z.coerce.number().positive(),
      taxRate: z.coerce.number().min(0).max(100).optional(),
      preparationTime: z.coerce.number().int().min(1).max(240).optional(),
      isVeg: multipartBoolean,
      isAvailable: multipartBoolean,
      sortOrder: z.coerce.number().optional(),
    });

    const parsed = schema.parse(req.body);
    const image = req.file ? `/uploads/menu/${req.file.filename}` : undefined;

    const data = await prisma.menuItem.create({
      data: { ...parsed, ...(image ? { image } : {}) },
      include: { category: true },
    });
    await cache.del('menu:public');
    res.status(201).json({ success: true, data });
  }
);

// PUT update item (with optional image)
router.put(
  '/items/:id',
  authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'),
  upload.single('image'),
  async (req, res) => {
    const schema = z.object({
      categoryId: z.string().optional(),
      name: z.string().optional(),
      description: z.string().optional(),
      basePrice: z.coerce.number().positive().optional(),
      taxRate: z.coerce.number().min(0).max(100).optional(),
      preparationTime: z.coerce.number().int().min(1).max(240).optional(),
      isVeg: multipartBoolean,
      isAvailable: multipartBoolean,
      sortOrder: z.coerce.number().optional(),
    });

    const parsed = schema.parse(req.body);
    const image = req.file ? `/uploads/menu/${req.file.filename}` : undefined;

    const data = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: { ...parsed, ...(image ? { image } : {}) },
      include: { category: true },
    });
    await cache.del('menu:public');
    res.json({ success: true, data });
  }
);

// DELETE item
router.delete('/items/:id', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  // Soft delete — mark unavailable and inactive
  await prisma.menuItem.update({
    where: { id: req.params.id },
    data: { isAvailable: false },
  });
  await cache.del('menu:public');
  res.json({ success: true, message: 'Item removed from menu' });
});

// PATCH availability toggle
router.patch('/items/:id/availability', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const { isAvailable } = z.object({ isAvailable: z.boolean() }).parse(req.body);
  const data = await prisma.menuItem.update({
    where: { id: req.params.id },
    data: { isAvailable },
    include: { category: true },
  });
  await cache.del('menu:public');
  res.json({ success: true, data });
});

// ── Variants ──────────────────────────────────────────────────────────────────
router.post('/items/:id/variants', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ name: z.string(), price: z.number().positive(), isDefault: z.boolean().optional() });
  const data = await prisma.itemVariant.create({ data: { menuItemId: req.params.id, ...schema.parse(req.body) } });
  await cache.del('menu:public');
  res.status(201).json({ success: true, data });
});

// ── Addons ────────────────────────────────────────────────────────────────────
router.post('/items/:id/addons', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), async (req, res) => {
  const schema = z.object({ name: z.string(), price: z.number().min(0) });
  const data = await prisma.itemAddon.create({ data: { menuItemId: req.params.id, ...schema.parse(req.body) } });
  await cache.del('menu:public');
  res.status(201).json({ success: true, data });
});

export default router;
