import { Router } from 'express';
import { billingController } from './controllers/billing.controller';
import { authenticate, authorize } from '../../middleware/authenticate';

const router = Router();

router.use(authenticate);

router.get('/preview', billingController.preview);
router.post('/', billingController.create);
router.get('/order/:orderId', billingController.getByOrder);
router.get('/order/:orderId/print', billingController.printBill);
router.put('/:id/void', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), billingController.voidBill);
router.post('/:id/refund', authorize('SUPER_ADMIN', 'OWNER', 'MANAGER'), billingController.refund);

export default router;
