import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { prisma } from '../../config/database';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();
router.use(authenticate);

const logoDir = path.join(process.cwd(), 'uploads', 'logos');
if (!fs.existsSync(logoDir)) fs.mkdirSync(logoDir, { recursive: true });

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, logoDir),
    filename: (_req, file, cb) => cb(null, `logo-${Date.now()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only images allowed'));
  },
});

// Get restaurant info
router.get('/restaurant', async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, include: { branch: { include: { restaurant: { include: { settings: true } } } } } });
  res.json({ success: true, data: user?.branch?.restaurant ?? null });
});

// Update restaurant info
router.put('/restaurant', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  const schema = z.object({ name: z.string().optional(), phone: z.string().optional(), address: z.string().optional(), gstNumber: z.string().optional(), fssaiNumber: z.string().optional(), currency: z.string().optional(), timezone: z.string().optional() });
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, include: { branch: true } });
  const restaurantId = user?.branch?.restaurantId;
  if (!restaurantId) {
    res.status(404).json({ success: false, message: 'Restaurant not found' });
    return;
  }
  const restaurant = await prisma.restaurant.update({ where: { id: restaurantId }, data: schema.parse(req.body) });
  res.json({ success: true, data: restaurant });
});

// Upload logo
router.post('/restaurant/logo', authorize('SUPER_ADMIN', 'OWNER'), logoUpload.single('logo'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ success: false, message: 'No file uploaded' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id: req.user!.userId }, include: { branch: true } });
  const restaurantId = user?.branch?.restaurantId;
  if (!restaurantId) {
    res.status(404).json({ success: false, message: 'Restaurant not found' });
    return;
  }
  const logo = `/uploads/logos/${req.file.filename}`;
  await prisma.restaurant.update({ where: { id: restaurantId }, data: { logo } });
  res.json({ success: true, data: { logo } });
});

// Get settings
router.get('/:restaurantId', async (req, res) => {
  const settings = await prisma.settings.findUnique({ where: { restaurantId: req.params.restaurantId } });
  res.json({ success: true, data: settings });
});

// Update settings
router.put('/:restaurantId', authorize('SUPER_ADMIN', 'OWNER'), async (req, res) => {
  const schema = z.object({
    cgstRate: z.coerce.number().optional(),
    sgstRate: z.coerce.number().optional(),
    serviceCharge: z.coerce.number().optional(),
    currency: z.string().optional(),
    currencySymbol: z.string().optional(),
    theme: z.string().optional(),
    printerType: z.string().optional(),
    printerIp: z.string().optional(),
    printerPort: z.coerce.number().optional(),
    receiptFooter: z.string().optional(),
    loyaltyRate: z.coerce.number().optional(),
  });
  const settings = await prisma.settings.upsert({
    where: { restaurantId: req.params.restaurantId },
    update: schema.parse(req.body),
    create: { restaurantId: req.params.restaurantId, ...schema.parse(req.body) },
  });
  res.json({ success: true, data: settings });
});

export default router;
