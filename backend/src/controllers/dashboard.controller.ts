import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Order } from '../models/Order';
import { Task } from '../models/Task';
import { User } from '../models/User';
import { STATUS_CODES } from "../constants/statusCode";


export const getDashboardStats = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, employee, exceptionType, priority } = req.query;

    const taskQuery: Record<string, any> = {};
    const orderQuery: Record<string, any> = {};

    if (startDate || endDate) {
      taskQuery.createdAt = {};
      orderQuery.orderDate = {};
      if (startDate) {
        taskQuery.createdAt.$gte = new Date(String(startDate));
        orderQuery.orderDate.$gte = new Date(String(startDate));
      }
      if (endDate) {
        taskQuery.createdAt.$lte = new Date(String(endDate));
        orderQuery.orderDate.$lte = new Date(String(endDate));
      }
    }

    if (employee && employee !== 'all') {
      taskQuery.assignedTo = employee;
      orderQuery.assignedEmployee = employee;
    }

    if (exceptionType && exceptionType !== 'all') {
      taskQuery.exceptionType = exceptionType;
    }

    if (priority && priority !== 'all') {
      taskQuery.priority = priority;
    }

    const now = new Date();

    const [
      totalOrders,
      ordersRequiringAttention,
      openTasks,
      inProgressTasks,
      resolvedTasks,
      overdueTasks,
      highPriorityTasks,
    ] = await Promise.all([
      Order.countDocuments(orderQuery),
      Order.countDocuments({ ...orderQuery, hasExceptions: true }),
      Task.countDocuments({ ...taskQuery, status: 'Open' }),
      Task.countDocuments({ ...taskQuery, status: 'In Progress' }),
      Task.countDocuments({ ...taskQuery, status: 'Resolved' }),
      Task.countDocuments({
        ...taskQuery,
        status: { $in: ['Open', 'In Progress'] },
        deadline: { $lt: now },
      }),
      Task.countDocuments({
        ...taskQuery,
        status: { $in: ['Open', 'In Progress'] },
        priority: 'High',
      }),
    ]);

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: {
        totalOrders,
        ordersRequiringAttention,
        openTasks,
        inProgressTasks,
        resolvedTasks,
        overdueTasks,
        highPriorityTasks,
        totalExceptions: openTasks + inProgressTasks + resolvedTasks,
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getDashboardCharts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;
    const taskQuery: Record<string, any> = {};

    if (startDate || endDate) {
      taskQuery.createdAt = {};
      if (startDate) taskQuery.createdAt.$gte = new Date(String(startDate));
      if (endDate) taskQuery.createdAt.$lte = new Date(String(endDate));
    }

    // 1. Exceptions by Category
    const categoryStats = await Task.aggregate([
      { $match: taskQuery },
      { $group: { _id: '$exceptionType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    // Map labels
    const categoryLabels: Record<string, string> = {
      UNCONFIRMED_DELAY: 'Unconfirmed (>2h)',
      DISPATCH_DELAY: 'Dispatch Delay (>24h)',
      SHIPMENT_DELAY: 'Shipment SLA Breached',
      FAILED_DELIVERY_ATTEMPT: 'Failed Delivery (NDR)',
      HIGH_VALUE_OVERDUE: 'High-Value Overdue',
      DATA_CORRECTION_REQUIRED: 'Data Correction Needed',
    };

    const formattedCategories = categoryStats.map((item) => ({
      category: item._id,
      label: categoryLabels[item._id] || item._id,
      count: item.count,
    }));

    // 2. Employee Workload (Active tasks per employee)
    const activeEmployees = await User.find({ isActive: true, role: { $in: ['Employee', 'Manager'] } })
      .select('_id name')
      .lean();

    const employeeAggregation = await Task.aggregate([
      { $match: { ...taskQuery, status: { $in: ['Open', 'In Progress'] } } },
      {
        $group: {
          _id: '$assignedTo',
          openCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] },
          },
          inProgressCount: {
            $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
          },
          overdueCount: {
            $sum: { $cond: [{ $lt: ['$deadline', new Date()] }, 1, 0] },
          },
          highPriorityCount: {
            $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] },
          },
          totalActive: { $sum: 1 },
        },
      },
    ]);

    const workloadMap = new Map<string, any>();
    employeeAggregation.forEach((item) => {
      if (item._id) workloadMap.set(item._id.toString(), item);
    });

    const formattedWorkload = activeEmployees.map((emp) => {
      const stats = workloadMap.get(emp._id.toString()) || {
        openCount: 0,
        inProgressCount: 0,
        overdueCount: 0,
        highPriorityCount: 0,
        totalActive: 0,
      };
      return {
        employeeId: emp._id,
        employeeName: emp.name,
        openTasks: stats.openCount,
        inProgressTasks: stats.inProgressCount,
        overdueTasks: stats.overdueCount,
        highPriorityTasks: stats.highPriorityCount,
        totalActiveTasks: stats.totalActive,
      };
    });

    // 3. Priority Distribution
    const priorityStats = await Task.aggregate([
      { $match: { ...taskQuery, status: { $in: ['Open', 'In Progress'] } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]);

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: {
        exceptionsByCategory: formattedCategories,
        employeeWorkload: formattedWorkload,
        priorityDistribution: priorityStats.map((p) => ({ priority: p._id, count: p.count })),
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getImmediateActionsQueue = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const urgentTasks = await Task.find({
      status: { $in: ['Open', 'In Progress'] },
      $or: [{ priority: 'High' }, { deadline: { $lt: new Date() } }],
    })
      .sort({ priority: 1, deadline: 1 })
      .limit(10)
      .populate('order');

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: urgentTasks,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
