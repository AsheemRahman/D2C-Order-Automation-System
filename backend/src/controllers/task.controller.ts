import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Task, TaskStatus } from '../models/Task';
import { User } from '../models/User';
import { logAuditEvent } from '../services/audit.service';
import { STATUS_CODES } from "../constants/statusCode";


export const getTasks = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      page = 1,
      limit = 25,
      search,
      status,
      priority,
      exceptionType,
      assignedTo,
      isOverdue,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const query: Record<string, any> = {};

    if (search) {
      const searchRegex = new RegExp(String(search).trim(), 'i');
      query.$or = [
        { orderId: searchRegex },
        { customerName: searchRegex },
        { customerPhone: searchRegex },
        { reason: searchRegex },
      ];
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    if (priority && priority !== 'all') {
      query.priority = priority;
    }

    if (exceptionType && exceptionType !== 'all') {
      query.exceptionType = exceptionType;
    }

    if (assignedTo && assignedTo !== 'all') {
      query.assignedTo = assignedTo;
    }

    if (isOverdue === 'true') {
      query.deadline = { $lt: new Date() };
      query.status = { $in: ['Open', 'In Progress'] };
    }

    const pageNum = Math.max(1, parseInt(String(page), 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(String(limit), 10)));
    const skip = (pageNum - 1) * limitNum;

    const sortOption: Record<string, 1 | -1> = {
      [String(sortBy)]: sortOrder === 'asc' ? 1 : -1,
    };

    const [tasks, total] = await Promise.all([
      Task.find(query)
        .populate('order')
        .populate('assignedTo', 'name email role department')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Task.countDocuments(query),
    ]);

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: tasks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getTaskById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const task = await Task.findById(id)
      .populate('order')
      .populate('assignedTo', 'name email role department');

    if (!task) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Task not found' });
      return;
    }

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: task,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const reassignTask = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { employeeId } = req.body;
    console.log('Reassigning task:', id, 'to employee:', employeeId);

    const task = await Task.findById(id);
    if (!task) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Task not found' });
      return;
    }

    const employee = await User.findById(employeeId);
    if (!employee) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Target employee not found' });
      return;
    }

    const previousAssigneeName = task.assignedToName;
    const previousAssigneeId = task.assignedTo;

    task.assignedTo = employee._id as any;
    task.assignedToName = employee.name;

    task.notes.push({
      author: req.user?._id as any,
      authorName: req.user?.name || 'Manager',
      message: `Task reassigned from ${previousAssigneeName} to ${employee.name}`,
      createdAt: new Date(),
    });

    await task.save();

    // Audit log
    await logAuditEvent({
      action: 'TASK_REASSIGNED',
      entityType: 'Task',
      entityId: task._id.toString(),
      orderId: task.orderId,
      user: req.user,
      details: `Reassigned task ${task._id} (Order ${task.orderId}) from ${previousAssigneeName} to ${employee.name}`,
      previousValue: { assignedTo: previousAssigneeId, assignedToName: previousAssigneeName },
      newValue: { assignedTo: employee._id, assignedToName: employee.name },
    });

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: `Task reassigned to ${employee.name}`,
      data: task,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};


export const updateTaskStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, resolutionNote } = req.body as { status: TaskStatus; resolutionNote?: string };

    const task = await Task.findById(id);
    if (!task) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Task not found' });
      return;
    }

    const prevStatus = task.status;
    task.status = status;

    if (status === 'Resolved') {
      task.resolvedAt = new Date();
      task.resolvedBy = req.user?._id;
      task.resolvedByName = req.user?.name;
    } else {
      task.resolvedAt = null;
      task.resolvedBy = null;
      task.resolvedByName = null;
    }

    if (resolutionNote) {
      task.notes.push({
        author: req.user?._id as any,
        authorName: req.user?.name || 'User',
        message: `Status changed to ${status}: ${resolutionNote}`,
        createdAt: new Date(),
      });
    }

    await task.save();

    // Audit log
    await logAuditEvent({
      action: 'TASK_STATUS_CHANGED',
      entityType: 'Task',
      entityId: task._id.toString(),
      orderId: task.orderId,
      user: req.user,
      details: `Changed task status from '${prevStatus}' to '${status}'${
        resolutionNote ? ` (Note: ${resolutionNote})` : ''
      }`,
      previousValue: { status: prevStatus },
      newValue: { status },
    });

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: `Task status updated to ${status}`,
      data: task,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const addTaskNote = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { message } = req.body;

    if (!message || !message.trim()) {
      res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: 'Note message cannot be empty' });
      return;
    }

    const task = await Task.findById(id);
    if (!task) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Task not found' });
      return;
    }

    task.notes.push({
      author: req.user?._id as any,
      authorName: req.user?.name || 'Staff',
      message: message.trim(),
      createdAt: new Date(),
    });

    await task.save();

    // Audit log
    await logAuditEvent({
      action: 'TASK_NOTE_ADDED',
      entityType: 'Task',
      entityId: task._id.toString(),
      orderId: task.orderId,
      user: req.user,
      details: `Added internal note to task ${task._id} (Order ${task.orderId}): "${message.trim()}"`,
    });

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: 'Note added successfully',
      data: task,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
