import { Router } from 'express';
import { paymentController } from './controllers/payment.controller';
import { authenticate, authorize } from '../../middleware/authenticate';

const router = Router();

// Webhook is public — provider calls it directly (no JWT)
router.post('/webhook', paymentController.webhook);

// All other routes require authentication
router.use(authenticate);

router.post('/create', paymentController.create);
router.get('/status/:billId', paymentController.status);
router.post('/cancel', paymentController.cancel);
router.post('/verify', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'CASHIER'), paymentController.manualVerify);
router.get('/dashboard', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), paymentController.dashboard);
router.get('/report', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER', 'ACCOUNTANT'), paymentController.report);

export default router;
