import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { AuditLog } from '../models/AuditLog';
import { STATUS_CODES } from "../constants/statusCode";


export const getAuditLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      page = 1,
      limit = 30,
      action,
      entityType,
      orderId,
      search,
      startDate,
      endDate,
    } = req.query;

    const query: Record<string, any> = {};

    if (action && action !== 'all') {
      query.action = action;
    }

    if (entityType && entityType !== 'all') {
      query.entityType = entityType;
    }

    if (orderId) {
      query.orderId = new RegExp(String(orderId).trim(), 'i');
    }

    if (search) {
      const searchRegex = new RegExp(String(search).trim(), 'i');
      query.$or = [
        { details: searchRegex },
        { performedByName: searchRegex },
        { orderId: searchRegex },
      ];
    }

    if (startDate || endDate) {
      query.timestamp = {};
      if (startDate) query.timestamp.$gte = new Date(String(startDate));
      if (endDate) query.timestamp.$lte = new Date(String(endDate));
    }

    const pageNum = Math.max(1, parseInt(String(page), 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(String(limit), 10)));
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      AuditLog.find(query).sort({ timestamp: -1 }).skip(skip).limit(limitNum),
      AuditLog.countDocuments(query),
    ]);

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: logs,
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
