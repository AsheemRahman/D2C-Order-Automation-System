import { AuditLog, AuditAction } from '../models/AuditLog';
import { IUser } from '../models/User';

interface LogActionParams {
  action: AuditAction;
  entityType: 'Order' | 'Task' | 'ImportBatch' | 'User' | 'RuleConfig';
  entityId: string;
  orderId?: string | null;
  user?: IUser | null;
  details: string;
  previousValue?: any;
  newValue?: any;
}

export const logAuditEvent = async (params: LogActionParams): Promise<void> => {
  try {
    await AuditLog.create({
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      orderId: params.orderId || null,
      performedBy: params.user?._id || null,
      performedByName: params.user?.name || 'System Automated Engine',
      performedByRole: params.user?.role || 'System',
      details: params.details,
      previousValue: params.previousValue || null,
      newValue: params.newValue || null,
      timestamp: new Date(),
    });
  } catch (err: any) {
    console.error('[AuditLog] Failed to record audit log:', err.message);
  }
};
