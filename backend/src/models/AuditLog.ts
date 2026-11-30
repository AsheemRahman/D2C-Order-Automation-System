import mongoose, { Document, Schema } from 'mongoose';

export type AuditAction =
  | 'IMPORT_BATCH'
  | 'ORDER_CREATED'
  | 'ORDER_UPDATED'
  | 'EXCEPTION_DETECTED'
  | 'TASK_ASSIGNED'
  | 'TASK_REASSIGNED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_NOTE_ADDED'
  | 'RULE_CONFIG_UPDATED'
  | 'USER_LOGIN';

export interface IAuditLog extends Document {
  action: AuditAction;
  entityType: 'Order' | 'Task' | 'ImportBatch' | 'User' | 'RuleConfig';
  entityId: string;
  orderId?: string | null;
  performedBy?: mongoose.Types.ObjectId | null;
  performedByName: string;
  performedByRole: string;
  details: string;
  previousValue?: any;
  newValue?: any;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    action: {
      type: String,
      enum: [
        'IMPORT_BATCH',
        'ORDER_CREATED',
        'ORDER_UPDATED',
        'EXCEPTION_DETECTED',
        'TASK_ASSIGNED',
        'TASK_REASSIGNED',
        'TASK_STATUS_CHANGED',
        'TASK_NOTE_ADDED',
        'RULE_CONFIG_UPDATED',
        'USER_LOGIN',
      ],
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ['Order', 'Task', 'ImportBatch', 'User', 'RuleConfig'],
      required: true,
      index: true,
    },
    entityId: { type: String, required: true },
    orderId: { type: String, default: null, index: true },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    performedByName: { type: String, required: true },
    performedByRole: { type: String, default: 'System' },
    details: { type: String, required: true },
    previousValue: { type: Schema.Types.Mixed, default: null },
    newValue: { type: Schema.Types.Mixed, default: null },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

AuditLogSchema.index({ timestamp: -1 });
AuditLogSchema.index({ orderId: 1, timestamp: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
