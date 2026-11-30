import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { User } from '../models/User';
import { Task } from '../models/Task';
import { logAuditEvent } from '../services/audit.service';
import { STATUS_CODES } from "../constants/statusCode";


export const getEmployeesWorkload = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employees = await User.find({ isActive: true }).select('_id name email role department phone');
    const now = new Date();

    const workloadData = await Promise.all(
      employees.map(async (emp) => {
        const [open, inProgress, resolved, overdue, highPriority] = await Promise.all([
          Task.countDocuments({ assignedTo: emp._id, status: 'Open' }),
          Task.countDocuments({ assignedTo: emp._id, status: 'In Progress' }),
          Task.countDocuments({ assignedTo: emp._id, status: 'Resolved' }),
          Task.countDocuments({
            assignedTo: emp._id,
            status: { $in: ['Open', 'In Progress'] },
            deadline: { $lt: now },
          }),
          Task.countDocuments({
            assignedTo: emp._id,
            status: { $in: ['Open', 'In Progress'] },
            priority: 'High',
          }),
        ]);

        return {
          employee: {
            id: emp._id,
            name: emp.name,
            email: emp.email,
            role: emp.role,
            department: emp.department,
            phone: emp.phone,
          },
          totalAssigned: open + inProgress + resolved,
          openTasks: open,
          inProgressTasks: inProgress,
          resolvedTasks: resolved,
          overdueTasks: overdue,
          highPriorityTasks: highPriority,
          activeTasks: open + inProgress,
        };
      })
    );
    res.status(STATUS_CODES.OK).json({ success: true, data: workloadData, });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const bulkReassignEmployeeTasks = async (req: AuthenticatedRequest,res: Response): Promise<void> => {
  try {
    const { fromEmployeeId, toEmployeeId, taskIds } = req.body;

    const targetEmployee = await User.findById(toEmployeeId);
    if (!targetEmployee) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Target employee not found' });
      return;
    }

    const query: Record<string, any> = {
      status: { $in: ['Open', 'In Progress'] },
    };

    if (taskIds && Array.isArray(taskIds) && taskIds.length > 0) {
      query._id = { $in: taskIds };
    } else if (fromEmployeeId) {
      query.assignedTo = fromEmployeeId;
    } else {
      res.status(STATUS_CODES.BAD_REQUEST).json({
        success: false,
        message: 'Must provide either specific taskIds or a source fromEmployeeId',
      });
      return;
    }

    const tasksToReassign = await Task.find(query);

    for (const task of tasksToReassign) {
      const prevName = task.assignedToName;
      task.assignedTo = targetEmployee._id as any;
      task.assignedToName = targetEmployee.name;
      task.notes.push({
        author: req.user?._id as any,
        authorName: req.user?.name || 'Manager',
        message: `Bulk reassigned from ${prevName} to ${targetEmployee.name}`,
        createdAt: new Date(),
      });
      await task.save();

      await logAuditEvent({
        action: 'TASK_REASSIGNED',
        entityType: 'Task',
        entityId: task._id.toString(),
        orderId: task.orderId,
        user: req.user,
        details: `Reassigned task ${task._id} to ${targetEmployee.name}`,
      });
    }

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: `Successfully reassigned ${tasksToReassign.length} tasks to ${targetEmployee.name}`,
      reassignedCount: tasksToReassign.length,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
