import mongoose, { Document, Schema } from 'mongoose';

export interface IImportRowError {
  rowNumber: number;
  orderId?: string;
  errors: string[];
}

export interface IImportBatch extends Document {
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errorSummary: IImportRowError[];
  uploadedBy?: mongoose.Types.ObjectId | null;
  uploadedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const ImportBatchSchema = new Schema<IImportBatch>(
  {
    fileName: { type: String, required: true },
    totalRows: { type: Number, required: true, default: 0 },
    validRows: { type: Number, required: true, default: 0 },
    invalidRows: { type: Number, required: true, default: 0 },
    errorSummary: [
      {
        rowNumber: { type: Number, required: true },
        orderId: { type: String },
        errors: [{ type: String, required: true }],
      },
    ],
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    uploadedByName: { type: String, default: 'System' },
  },
  { timestamps: true }
);

export const ImportBatch = mongoose.model<IImportBatch>('ImportBatch', ImportBatchSchema);
