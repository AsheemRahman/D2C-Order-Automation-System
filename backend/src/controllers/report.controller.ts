import { Response } from 'express';
import { Parser } from 'json2csv';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Task } from '../models/Task';
import { STATUS_CODES } from "../constants/statusCode";


export const getDailyReport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { reportType = 'all', startDate, endDate, priority, employee } = req.query;

    const query: Record<string, any> = {};

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(String(startDate));
      if (endDate) query.createdAt.$lte = new Date(String(endDate));
    }

    if (priority && priority !== 'all') {
      query.priority = priority;
    }

    if (employee && employee !== 'all') {
      query.assignedTo = employee;
    }

    const now = new Date();

    if (reportType === 'new') {
      // Created today or within 24h
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      query.createdAt = { $gte: dayAgo };
    } else if (reportType === 'unresolved') {
      query.status = { $in: ['Open', 'In Progress'] };
    } else if (reportType === 'overdue') {
      query.status = { $in: ['Open', 'In Progress'] };
      query.deadline = { $lt: now };
    } else if (reportType === 'high_priority') {
      query.priority = 'High';
      query.status = { $in: ['Open', 'In Progress'] };
    }

    const tasks = await Task.find(query)
      .populate('order')
      .populate('assignedTo', 'name email department')
      .sort({ createdAt: -1 });

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: tasks,
      count: tasks.length,
      reportType,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const exportReportCsv = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { reportType = 'all', startDate, endDate, priority, employee } = req.query;

    const query: Record<string, any> = {};

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(String(startDate));
      if (endDate) query.createdAt.$lte = new Date(String(endDate));
    }

    if (priority && priority !== 'all') {
      query.priority = priority;
    }

    if (employee && employee !== 'all') {
      query.assignedTo = employee;
    }

    const now = new Date();

    if (reportType === 'new') {
      const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      query.createdAt = { $gte: dayAgo };
    } else if (reportType === 'unresolved') {
      query.status = { $in: ['Open', 'In Progress'] };
    } else if (reportType === 'overdue') {
      query.status = { $in: ['Open', 'In Progress'] };
      query.deadline = { $lt: now };
    } else if (reportType === 'high_priority') {
      query.priority = 'High';
      query.status = { $in: ['Open', 'In Progress'] };
    }

    const tasks = await Task.find(query)
      .populate('order')
      .populate('assignedTo', 'name email department')
      .sort({ createdAt: -1 });

    const rows = tasks.map((t) => {
      const isOverdue = t.status !== 'Resolved' && new Date(t.deadline) < now;
      return {
        'Task ID': t._id.toString(),
        'Order ID': t.orderId,
        'Customer Name': t.customerName,
        'Customer Phone': t.customerPhone,
        'Exception Type': t.exceptionType,
        'Reason for Exception': t.reason,
        Priority: t.priority,
        'Recommended Action': t.recommendedAction,
        'Assigned Employee': t.assignedToName || 'Unassigned',
        Status: t.status,
        Deadline: new Date(t.deadline).toLocaleString('en-IN'),
        'Is Overdue': isOverdue ? 'YES' : 'NO',
        'Created At': new Date(t.createdAt).toLocaleString('en-IN'),
        'Resolved At': t.resolvedAt ? new Date(t.resolvedAt).toLocaleString('en-IN') : 'N/A',
      };
    });

    const fields = [
      'Task ID',
      'Order ID',
      'Customer Name',
      'Customer Phone',
      'Exception Type',
      'Reason for Exception',
      'Priority',
      'Recommended Action',
      'Assigned Employee',
      'Status',
      'Deadline',
      'Is Overdue',
      'Created At',
      'Resolved At',
    ];

    const json2csvParser = new Parser({ fields });
    const csv = json2csvParser.parse(rows);

    const timestamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="exception_report_${reportType}_${timestamp}.csv"`);
    res.status(STATUS_CODES.OK).send(csv);
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
