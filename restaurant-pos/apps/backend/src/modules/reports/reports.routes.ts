import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/authenticate';
import { reportsService } from './services/reports.service';

const router = Router();
router.use(authenticate);
router.use(authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'ACCOUNTANT'));

const parseDateRange = (req: any) => {
  const startDate = new Date(req.query.startDate as string ?? new Date().toISOString().split('T')[0]);
  const endDate = new Date(req.query.endDate as string ?? new Date().toISOString().split('T')[0]);
  // Make endDate inclusive by setting it to end of day
  endDate.setHours(23, 59, 59, 999);
  return { startDate, endDate, branchId: req.query.branchId as string };
};

router.get('/dashboard', async (req, res) => {
  const data = await reportsService.getDashboard(req.query.branchId as string);
  res.json({ success: true, data });
});

router.get('/sales', async (req, res) => {
  const { branchId, startDate, endDate } = parseDateRange(req);
  const data = await reportsService.getSalesReport(branchId, startDate, endDate);
  res.json({ success: true, data });
});

router.get('/tax', async (req, res) => {
  const { branchId, startDate, endDate } = parseDateRange(req);
  const data = await reportsService.getTaxReport(branchId, startDate, endDate);
  res.json({ success: true, data });
});

router.get('/items', async (req, res) => {
  const { branchId, startDate, endDate } = parseDateRange(req);
  const data = await reportsService.getItemSalesReport(branchId, startDate, endDate);
  res.json({ success: true, data });
});

router.get('/categories', async (req, res) => {
  const { branchId, startDate, endDate } = parseDateRange(req);
  const data = await reportsService.getCategorySalesReport(branchId, startDate, endDate);
  res.json({ success: true, data });
});

router.get('/expenses', async (req, res) => {
  const { branchId, startDate, endDate } = parseDateRange(req);
  const data = await reportsService.getExpenseReport(branchId, startDate, endDate);
  res.json({ success: true, data });
});

export default router;
