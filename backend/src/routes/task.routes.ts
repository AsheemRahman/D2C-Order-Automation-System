import { Router } from 'express';
import {
  getTasks,
  getTaskById,
  reassignTask,
  updateTaskStatus,
  addTaskNote,
} from '../controllers/task.controller';
import { authenticate, requireRoles } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/', getTasks);
router.get('/:id', getTaskById);
router.patch('/:id/assign', requireRoles(['Admin', 'Manager']), reassignTask);
router.patch('/:id/status', updateTaskStatus);
router.post('/:id/notes', addTaskNote);

export default router;
