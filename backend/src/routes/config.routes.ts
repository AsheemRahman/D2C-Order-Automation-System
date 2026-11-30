import { Router } from 'express';
import { getRuleConfiguration, updateRuleConfiguration } from '../controllers/config.controller';
import { authenticate, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', getRuleConfiguration);
router.patch('/', requireRoles(['Admin', 'Manager']), updateRuleConfiguration);

export default router;
