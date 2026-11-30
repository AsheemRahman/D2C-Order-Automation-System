import { Router } from 'express';
import {
  previewImport,
  confirmImport,
  getImportBatches,
  downloadSampleTemplate,
  uploadMiddleware,
} from '../controllers/import.controller';
import { authenticate, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.post('/preview', requireRoles(['Admin', 'Manager']), uploadMiddleware, previewImport);
router.post('/confirm', requireRoles(['Admin', 'Manager']), confirmImport);
router.get('/batches', getImportBatches);
router.get('/sample-template', downloadSampleTemplate);

export default router;
