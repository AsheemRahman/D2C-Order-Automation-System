import { Router } from 'express';
import {
  getDashboardStats,
  getDashboardCharts,
  getImmediateActionsQueue,
} from '../controllers/dashboard.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/stats', getDashboardStats);
router.get('/charts', getDashboardCharts);
router.get('/immediate-actions', getImmediateActionsQueue);

export default router;
