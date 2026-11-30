import { addHours, differenceInHours } from 'date-fns';
import { IOrder, Order } from '../models/Order';
import { Task, ITask, ExceptionType, TaskPriority } from '../models/Task';
import { RuleConfig, IRuleConfig } from '../models/RuleConfig';
import { User, IUser } from '../models/User';
import { logAuditEvent } from './audit.service';

export interface EvaluatedException {
  exceptionType: ExceptionType;
  reason: string;
  priority: TaskPriority;
  recommendedAction: string;
  deadlineHours: number;
}

// Get or initialize active rule configuration
export const getActiveRuleConfig = async (): Promise<IRuleConfig> => {
  let config = await RuleConfig.findOne();
  if (!config) {
    config = await RuleConfig.create({
      unconfirmedHoursThreshold: 2,
      dispatchDelayHoursThreshold: 24,
      highValueThreshold: 5000,
      unconfirmedDeadlineHours: 2,
      dispatchDelayDeadlineHours: 4,
      shipmentDelayDeadlineHours: 8,
      failedDeliveryDeadlineHours: 4,
      highValueDeadlineHours: 4,
    });
  }
  return config;
};

// Find least-loaded employee or assigned employee
export const pickAssignee = async (
  orderEmployeeId?: any
): Promise<{ id: any; name: string }> => {
  if (orderEmployeeId) {
    const employee = await User.findById(orderEmployeeId);
    if (employee && employee.isActive) {
      return { id: employee._id, name: employee.name };
    }
  }

  // Find active employees and pick the one with fewest open tasks
  const employees = await User.find({ isActive: true, role: { $in: ['Employee', 'Manager'] } });
  if (employees.length === 0) {
    return { id: null, name: 'Unassigned' };
  }

  // Aggregate current open task counts
  const taskCounts = await Task.aggregate([
    { $match: { status: { $in: ['Open', 'In Progress'] } } },
    { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
  ]);

  const countMap = new Map<string, number>();
  taskCounts.forEach((tc) => {
    if (tc._id) countMap.set(tc._id.toString(), tc.count);
  });

  // Sort employees by lowest workload
  employees.sort((a, b) => {
    const countA = countMap.get(a._id.toString()) || 0;
    const countB = countMap.get(b._id.toString()) || 0;
    return countA - countB;
  });

  const chosen = employees[0];
  return { id: chosen._id, name: chosen.name };
};

export const evaluateOrderRules = async (
  order: IOrder,
  actingUser?: IUser | null
): Promise<ITask[]> => {
  const config = await getActiveRuleConfig();
  const now = new Date();
  const detectedExceptions: EvaluatedException[] = [];

  // Data sanity check as per assignment PDF:
  // "Do not flag an order if the required information is unavailable; identify it as needing data correction instead."
  let needsDataCorrection = false;
  let correctionReason = '';

  // If order is dispatched but expectedDeliveryDate is missing
  if (order.orderStatus === 'dispatched' && !order.expectedDeliveryDate) {
    needsDataCorrection = true;
    correctionReason = 'Dispatched order is missing an Expected Delivery Date (EDD).';
  }

  // If order is delivered or dispatched but dispatchDate is missing
  if ((order.orderStatus === 'dispatched' || order.orderStatus === 'delivered') && !order.dispatchDate) {
    needsDataCorrection = true;
    correctionReason = 'Dispatched/Delivered order is missing a valid Dispatch Date.';
  }

  if (needsDataCorrection) {
    detectedExceptions.push({
      exceptionType: 'DATA_CORRECTION_REQUIRED',
      reason: correctionReason,
      priority: 'Medium',
      recommendedAction: 'Logistics data correction: Update missing dispatch or expected delivery dates in order records.',
      deadlineHours: 12,
    });
  } else {
    // -------------------------------------------------------------------------
    // Rule 1: Unconfirmed orders (> unconfirmedHoursThreshold, default: 2 hours)
    // -------------------------------------------------------------------------
    if (order.orderStatus === 'unconfirmed') {
      const hoursSinceOrder = differenceInHours(now, new Date(order.orderDate));
      if (hoursSinceOrder >= config.unconfirmedHoursThreshold) {
        detectedExceptions.push({
          exceptionType: 'UNCONFIRMED_DELAY',
          reason: `Order has remained unconfirmed for ${hoursSinceOrder} hours (exceeds ${config.unconfirmedHoursThreshold}h SLA).`,
          priority: 'Medium',
          recommendedAction: 'Call customer to confirm order items and verify delivery address.',
          deadlineHours: config.unconfirmedDeadlineHours,
        });
      }
    }

    // -------------------------------------------------------------------------
    // Rule 2: Dispatch delays (confirmed > dispatchDelayHoursThreshold, default: 24 hours)
    // -------------------------------------------------------------------------
    if (order.orderStatus === 'confirmed' && !order.dispatchDate) {
      const hoursSinceOrder = differenceInHours(now, new Date(order.orderDate));
      if (hoursSinceOrder >= config.dispatchDelayHoursThreshold) {
        detectedExceptions.push({
          exceptionType: 'DISPATCH_DELAY',
          reason: `Confirmed order has not been dispatched after ${hoursSinceOrder} hours (exceeds ${config.dispatchDelayHoursThreshold}h SLA).`,
          priority: 'High',
          recommendedAction: 'Escalate to warehouse fulfillment team to expedite packaging and dispatch immediately.',
          deadlineHours: config.dispatchDelayDeadlineHours,
        });
      }
    }

    // -------------------------------------------------------------------------
    // Rule 3: Shipment delays (dispatched and expectedDeliveryDate passed without delivery)
    // -------------------------------------------------------------------------
    if (
      order.orderStatus === 'dispatched' &&
      order.expectedDeliveryDate &&
      new Date(order.expectedDeliveryDate) < now
    ) {
      const hoursOverdue = differenceInHours(now, new Date(order.expectedDeliveryDate));
      detectedExceptions.push({
        exceptionType: 'SHIPMENT_DELAY',
        reason: `Shipment is overdue by ${hoursOverdue} hours past the expected delivery date (${new Date(
          order.expectedDeliveryDate
        ).toLocaleDateString()}).`,
        priority: 'High',
        recommendedAction: 'Check courier tracking portal and raise an urgent transit escalation ticket with the courier partner.',
        deadlineHours: config.shipmentDelayDeadlineHours,
      });
    }

    // -------------------------------------------------------------------------
    // Rule 4: Failed delivery attempt (NDR - Non Delivery Report)
    // -------------------------------------------------------------------------
    if (order.orderStatus === 'failed_delivery') {
      detectedExceptions.push({
        exceptionType: 'FAILED_DELIVERY_ATTEMPT',
        reason: 'Courier reported a failed delivery attempt. Immediate customer intervention required to prevent RTO.',
        priority: 'High',
        recommendedAction: 'Contact customer immediately via call to resolve address/door-closed issue and request courier re-attempt.',
        deadlineHours: config.failedDeliveryDeadlineHours,
      });
    }

    // -------------------------------------------------------------------------
    // Rule 5: High-value orders (> ₹5,000 overdue and undelivered)
    // -------------------------------------------------------------------------
    if (
      order.orderValue >= config.highValueThreshold &&
      order.orderStatus !== 'delivered' &&
      order.orderStatus !== 'cancelled' &&
      order.expectedDeliveryDate &&
      new Date(order.expectedDeliveryDate) < now
    ) {
      detectedExceptions.push({
        exceptionType: 'HIGH_VALUE_OVERDUE',
        reason: `High-value order (₹${order.orderValue.toLocaleString(
          'en-IN'
        )}) is overdue and undelivered past expected delivery date.`,
        priority: 'High',
        recommendedAction: 'VIP priority handling: Dedicated manager outreach and priority courier logistics follow-up.',
        deadlineHours: config.highValueDeadlineHours,
      });
    }
  }

  const createdTasks: ITask[] = [];

  // Idempotent Task Creation: Prevent duplicate active tasks
  for (const ex of detectedExceptions) {
    const existingActiveTask = await Task.findOne({
      orderId: order.orderId,
      exceptionType: ex.exceptionType,
      status: { $in: ['Open', 'In Progress'] },
    });

    if (!existingActiveTask) {
      const assignee = await pickAssignee(order.assignedEmployee);
      const deadline = addHours(now, ex.deadlineHours);

      const newTask = await Task.create({
        order: order._id,
        orderId: order.orderId,
        customerName: order.customerName,
        customerPhone: order.phoneNumber,
        exceptionType: ex.exceptionType,
        reason: ex.reason,
        priority: ex.priority,
        recommendedAction: ex.recommendedAction,
        assignedTo: assignee.id,
        assignedToName: assignee.name,
        deadline,
        status: 'Open',
        notes: [
          {
            author: actingUser?._id || assignee.id,
            authorName: actingUser?.name || 'Rules Automation Engine',
            message: `Task automatically generated: ${ex.reason}`,
            createdAt: now,
          },
        ],
      });

      createdTasks.push(newTask);

      // Audit Log for Task Creation
      await logAuditEvent({
        action: 'EXCEPTION_DETECTED',
        entityType: 'Task',
        entityId: newTask._id.toString(),
        orderId: order.orderId,
        user: actingUser,
        details: `Generated exception ${ex.exceptionType} for Order ${order.orderId}. Priority: ${ex.priority}, Assigned to: ${assignee.name}`,
        newValue: {
          exceptionType: ex.exceptionType,
          priority: ex.priority,
          assignedToName: assignee.name,
        },
      });
    }
  }

  // Update order flag if exceptions exist
  const activeTaskCount = await Task.countDocuments({
    orderId: order.orderId,
    status: { $in: ['Open', 'In Progress'] },
  });

  await Order.findByIdAndUpdate(order._id, {
    hasExceptions: activeTaskCount > 0,
    dataCorrectionNeeded: needsDataCorrection,
    correctionReason: needsDataCorrection ? correctionReason : null,
  });

  return createdTasks;
};

// Re-evaluate all orders (useful when RuleConfig changes, e.g. 24h -> 12h for live interview challenge!)
export const reevaluateAllOrders = async (
  actingUser?: IUser | null
): Promise<{ totalOrdersEvaluated: number; newExceptionsCount: number }> => {
  const orders = await Order.find();
  let totalNewExceptions = 0;

  for (const order of orders) {
    const newTasks = await evaluateOrderRules(order, actingUser);
    totalNewExceptions += newTasks.length;
  }

  return {
    totalOrdersEvaluated: orders.length,
    newExceptionsCount: totalNewExceptions,
  };
};
