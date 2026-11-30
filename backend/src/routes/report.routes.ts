import { Router } from 'express';
import { getDailyReport, exportReportCsv } from '../controllers/report.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/daily', getDailyReport);
router.get('/export', exportReportCsv);

export default router;
