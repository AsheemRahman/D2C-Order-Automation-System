import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { Order } from '../models/Order';
import { Task } from '../models/Task';
import { evaluateOrderRules } from '../services/ruleEngine.service';
import { logAuditEvent } from '../services/audit.service';
import { STATUS_CODES } from "../constants/statusCode";


export const getOrders = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      status,
      paymentType,
      hasExceptions,
      dataCorrectionNeeded,
      startDate,
      endDate,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const query: Record<string, any> = {};

    if (search) {
      const searchRegex = new RegExp(String(search).trim(), 'i');
      query.$or = [
        { orderId: searchRegex },
        { customerName: searchRegex },
        { phoneNumber: searchRegex },
      ];
    }

    if (status && status !== 'all') {
      query.orderStatus = status;
    }

    if (paymentType && paymentType !== 'all') {
      query.paymentType = paymentType;
    }

    if (hasExceptions !== undefined && hasExceptions !== 'all') {
      query.hasExceptions = hasExceptions === 'true';
    }

    if (dataCorrectionNeeded !== undefined && dataCorrectionNeeded !== 'all') {
      query.dataCorrectionNeeded = dataCorrectionNeeded === 'true';
    }

    if (startDate || endDate) {
      query.orderDate = {};
      if (startDate) query.orderDate.$gte = new Date(String(startDate));
      if (endDate) query.orderDate.$lte = new Date(String(endDate));
    }

    const pageNum = Math.max(1, parseInt(String(page), 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(String(limit), 10)));
    const skip = (pageNum - 1) * limitNum;

    const sortOption: Record<string, 1 | -1> = {
      [String(sortBy)]: sortOrder === 'asc' ? 1 : -1,
    };

    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate('assignedEmployee', 'name email role department')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Order.countDocuments(query),
    ]);

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: orders,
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

export const getOrderById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { orderId: id.toUpperCase() }],
    }).populate('assignedEmployee', 'name email role department');

    if (!order) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Order not found' });
      return;
    }

    const tasks = await Task.find({ orderId: order.orderId }).sort({ createdAt: -1 });

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: {
        order,
        tasks,
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const createOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      orderId,
      orderDate,
      customerName,
      phoneNumber,
      orderValue,
      paymentType,
      orderStatus,
      dispatchDate,
      expectedDeliveryDate,
      assignedEmployee,
    } = req.body;

    const existing = await Order.findOne({ orderId: orderId.toUpperCase().trim() });
    if (existing) {
      res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: `Order ID ${orderId} already exists.` });
      return;
    }

    const newOrder = await Order.create({
      orderId: orderId.toUpperCase().trim(),
      orderDate: new Date(orderDate),
      customerName,
      phoneNumber,
      orderValue: Number(orderValue),
      paymentType,
      orderStatus,
      dispatchDate: dispatchDate ? new Date(dispatchDate) : null,
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
      assignedEmployee: assignedEmployee || null,
    });

    // Evaluate rules
    await evaluateOrderRules(newOrder, req.user);

    // Audit log
    await logAuditEvent({
      action: 'ORDER_CREATED',
      entityType: 'Order',
      entityId: newOrder._id.toString(),
      orderId: newOrder.orderId,
      user: req.user,
      details: `Created new order ${newOrder.orderId} for customer ${newOrder.customerName}`,
      newValue: newOrder.toObject(),
    });

    res.status(STATUS_CODES.CREATED).json({
      success: true,
      message: 'Order created successfully',
      data: newOrder,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const updateOrder = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const order = await Order.findOne({
      $or: [{ _id: id.match(/^[0-9a-fA-F]{24}$/) ? id : null }, { orderId: id.toUpperCase() }],
    });

    if (!order) {
      res.status(STATUS_CODES.NOT_FOUND).json({ success: false, message: 'Order not found' });
      return;
    }

    const prevValue = order.toObject();

    // Apply allowed updates
    if (updates.customerName) order.customerName = updates.customerName;
    if (updates.phoneNumber) order.phoneNumber = updates.phoneNumber;
    if (updates.orderValue !== undefined) order.orderValue = Number(updates.orderValue);
    if (updates.paymentType) order.paymentType = updates.paymentType;
    if (updates.orderStatus) order.orderStatus = updates.orderStatus;
    if (updates.dispatchDate !== undefined)
      order.dispatchDate = updates.dispatchDate ? new Date(updates.dispatchDate) : null;
    if (updates.expectedDeliveryDate !== undefined)
      order.expectedDeliveryDate = updates.expectedDeliveryDate
        ? new Date(updates.expectedDeliveryDate)
        : null;
    if (updates.deliveryAttemptDate !== undefined)
      order.deliveryAttemptDate = updates.deliveryAttemptDate
        ? new Date(updates.deliveryAttemptDate)
        : null;
    if (updates.assignedEmployee !== undefined)
      order.assignedEmployee = updates.assignedEmployee || null;

    await order.save();

    // Re-evaluate rules on modified order
    await evaluateOrderRules(order, req.user);

    // If order was marked delivered or cancelled, auto-resolve open tasks for this order
    if (order.orderStatus === 'delivered' || order.orderStatus === 'cancelled') {
      await Task.updateMany(
        { orderId: order.orderId, status: { $in: ['Open', 'In Progress'] } },
        {
          status: 'Resolved',
          resolvedAt: new Date(),
          resolvedBy: req.user?._id,
          resolvedByName: req.user?.name,
          $push: {
            notes: {
              author: req.user?._id,
              authorName: req.user?.name || 'System',
              message: `Task automatically marked resolved because order status changed to ${order.orderStatus}.`,
              createdAt: new Date(),
            },
          },
        }
      );
    }

    // Audit log
    await logAuditEvent({
      action: 'ORDER_UPDATED',
      entityType: 'Order',
      entityId: order._id.toString(),
      orderId: order.orderId,
      user: req.user,
      details: `Updated order ${order.orderId}`,
      previousValue: prevValue,
      newValue: order.toObject(),
    });

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: 'Order updated and rules re-evaluated',
      data: order,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
