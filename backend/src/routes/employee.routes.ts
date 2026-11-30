import { Router } from 'express';
import {
  getEmployeesWorkload,
  bulkReassignEmployeeTasks,
} from '../controllers/employee.controller';
import { authenticate, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/workload', getEmployeesWorkload);
router.post('/reassign', requireRoles(['Admin', 'Manager']), bulkReassignEmployeeTasks);

export default router;
