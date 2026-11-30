import mongoose, { Document, Schema } from 'mongoose';

export interface IRuleConfig extends Document {
  unconfirmedHoursThreshold: number; // default: 2
  dispatchDelayHoursThreshold: number; // default: 24 (can be changed to 12)
  highValueThreshold: number; // default: 5000
  unconfirmedDeadlineHours: number; // default: 2
  dispatchDelayDeadlineHours: number; // default: 4
  shipmentDelayDeadlineHours: number; // default: 8
  failedDeliveryDeadlineHours: number; // default: 4 (immediate)
  highValueDeadlineHours: number; // default: 4
  updatedBy?: mongoose.Types.ObjectId | null;
  updatedByName?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const RuleConfigSchema = new Schema<IRuleConfig>(
  {
    unconfirmedHoursThreshold: { type: Number, default: 2, min: 0.1 },
    dispatchDelayHoursThreshold: { type: Number, default: 24, min: 0.1 },
    highValueThreshold: { type: Number, default: 5000, min: 1 },
    unconfirmedDeadlineHours: { type: Number, default: 2, min: 0.5 },
    dispatchDelayDeadlineHours: { type: Number, default: 4, min: 0.5 },
    shipmentDelayDeadlineHours: { type: Number, default: 8, min: 0.5 },
    failedDeliveryDeadlineHours: { type: Number, default: 4, min: 0.5 },
    highValueDeadlineHours: { type: Number, default: 4, min: 0.5 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedByName: { type: String, default: null },
  },
  { timestamps: true }
);

export const RuleConfig = mongoose.model<IRuleConfig>('RuleConfig', RuleConfigSchema);
