import mongoose, { Document, Schema } from 'mongoose';

export type ExceptionType =
  | 'UNCONFIRMED_DELAY'
  | 'DISPATCH_DELAY'
  | 'SHIPMENT_DELAY'
  | 'FAILED_DELIVERY_ATTEMPT'
  | 'HIGH_VALUE_OVERDUE'
  | 'DATA_CORRECTION_REQUIRED';

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Open' | 'In Progress' | 'Resolved';

export interface ITaskNote {
  author: mongoose.Types.ObjectId;
  authorName: string;
  message: string;
  createdAt: Date;
}

export interface ITask extends Document {
  order: mongoose.Types.ObjectId;
  orderId: string;
  customerName: string;
  customerPhone: string;
  exceptionType: ExceptionType;
  reason: string;
  priority: TaskPriority;
  recommendedAction: string;
  assignedTo?: mongoose.Types.ObjectId | null;
  assignedToName: string;
  deadline: Date;
  status: TaskStatus;
  notes: ITaskNote[];
  resolvedAt?: Date | null;
  resolvedBy?: mongoose.Types.ObjectId | null;
  resolvedByName?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const TaskNoteSchema = new Schema<ITaskNote>(
  {
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    authorName: { type: String, required: true },
    message: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const TaskSchema = new Schema<ITask>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderId: { type: String, required: true, uppercase: true, trim: true, index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    exceptionType: {
      type: String,
      enum: [
        'UNCONFIRMED_DELAY',
        'DISPATCH_DELAY',
        'SHIPMENT_DELAY',
        'FAILED_DELIVERY_ATTEMPT',
        'HIGH_VALUE_OVERDUE',
        'DATA_CORRECTION_REQUIRED',
      ],
      required: true,
      index: true,
    },
    reason: { type: String, required: true },
    priority: { type: String, enum: ['High', 'Medium', 'Low'], required: true, index: true },
    recommendedAction: { type: String, required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedToName: { type: String, default: 'Unassigned', index: true },
    deadline: { type: Date, required: true, index: true },
    status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open', index: true },
    notes: [TaskNoteSchema],
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedByName: { type: String, default: null },
  },
  { timestamps: true }
);

// Indexes
TaskSchema.index({ status: 1, deadline: 1 });
TaskSchema.index({ assignedTo: 1, status: 1 });
TaskSchema.index({ exceptionType: 1, status: 1 });
// Idempotency: Prevent duplicate active (Open or In Progress) tasks for same order & exceptionType
TaskSchema.index(
  { orderId: 1, exceptionType: 1, status: 1 },
  { unique: false }
);

export const Task = mongoose.model<ITask>('Task', TaskSchema);
