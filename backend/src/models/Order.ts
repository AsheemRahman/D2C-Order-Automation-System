import mongoose, { Document, Schema } from 'mongoose';

export type PaymentType = 'prepaid' | 'cod';
export type OrderStatus =
  | 'unconfirmed'
  | 'confirmed'
  | 'dispatched'
  | 'delivered'
  | 'failed_delivery'
  | 'cancelled';

export interface IOrder extends Document {
  orderId: string;
  orderDate: Date;
  customerName: string;
  phoneNumber: string;
  orderValue: number;
  paymentType: PaymentType;
  orderStatus: OrderStatus;
  dispatchDate?: Date | null;
  expectedDeliveryDate?: Date | null;
  deliveryAttemptDate?: Date | null;
  assignedEmployee?: mongoose.Types.ObjectId | null;
  importBatchId?: mongoose.Types.ObjectId | null;
  hasExceptions: boolean;
  dataCorrectionNeeded: boolean;
  correctionReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderId: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    orderDate: { type: Date, required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    phoneNumber: { type: String, required: true, trim: true },
    orderValue: { type: Number, required: true, min: 0 },
    paymentType: { type: String, enum: ['prepaid', 'cod'], required: true, lowercase: true },
    orderStatus: {
      type: String,
      enum: ['unconfirmed', 'confirmed', 'dispatched', 'delivered', 'failed_delivery', 'cancelled'],
      required: true,
      lowercase: true,
      index: true,
    },
    dispatchDate: { type: Date, default: null },
    expectedDeliveryDate: { type: Date, default: null, index: true },
    deliveryAttemptDate: { type: Date, default: null },
    assignedEmployee: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    importBatchId: { type: Schema.Types.ObjectId, ref: 'ImportBatch', default: null, index: true },
    hasExceptions: { type: Boolean, default: false, index: true },
    dataCorrectionNeeded: { type: Boolean, default: false, index: true },
    correctionReason: { type: String, default: null },
  },
  { timestamps: true }
);

// Helpful Compound indexes
OrderSchema.index({ orderStatus: 1, orderDate: 1 });
OrderSchema.index({ expectedDeliveryDate: 1, orderStatus: 1 });
OrderSchema.index({ hasExceptions: 1, orderStatus: 1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
