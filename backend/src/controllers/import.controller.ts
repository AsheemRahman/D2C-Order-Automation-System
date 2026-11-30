import { Response } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { parseFileBuffer, commitImport } from '../services/import.service';
import { ImportBatch } from '../models/ImportBatch';
import { STATUS_CODES } from "../constants/statusCode";


// Configure multer memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'application/csv',
      'text/plain',
    ];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(xlsx|xls|csv)$/i)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel (.xlsx, .xls) and CSV (.csv) files are allowed.'));
    }
  },
});

export const uploadMiddleware = upload.single('file');

export const previewImport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: 'No file was uploaded.' });
      return;
    }

    const preview = await parseFileBuffer(req.file.buffer, req.file.originalname);
    res.status(STATUS_CODES.OK).json({
      success: true,
      data: preview,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: error.message });
  }
};

export const confirmImport = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { previewData } = req.body;
    if (!previewData || !previewData.validRows || previewData.validRows.length === 0) {
      res.status(STATUS_CODES.BAD_REQUEST).json({ success: false, message: 'Invalid or empty preview data provided.' });
      return;
    }

    if (!req.user) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Authentication required' });
      return;
    }

    const result = await commitImport(previewData, req.user);
    res.status(STATUS_CODES.CREATED).json({
      success: true,
      message: `Successfully imported ${result.importedCount} orders. ${result.exceptionsGenerated} exceptions were flagged.`,
      data: result,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getImportBatches = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const batches = await ImportBatch.find().sort({ createdAt: -1 }).limit(50);
    res.status(STATUS_CODES.OK).json({
      success: true,
      data: batches,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const downloadSampleTemplate = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const sampleHeaders = [
      {
        'Order ID': 'NAT-1001',
        'Order Date': '2026-10-20 10:30',
        'Customer Name': 'Arun Kumar',
        'Phone Number': '+91-9876543210',
        'Order Value': 2499,
        'Payment Type': 'prepaid',
        'Order Status': 'confirmed',
        'Dispatch Date': '',
        'Expected Delivery Date': '2026-10-25',
        'Assigned Employee': 'Priya Nair',
      },
      {
        'Order ID': 'NAT-1002',
        'Order Date': '2026-10-18 14:15',
        'Customer Name': 'Deepa Menon',
        'Phone Number': '+91-9845123456',
        'Order Value': 5800,
        'Payment Type': 'cod',
        'Order Status': 'dispatched',
        'Dispatch Date': '2026-10-19',
        'Expected Delivery Date': '2026-10-22',
        'Assigned Employee': 'Rahul Sharma',
      },
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sampleHeaders);
    XLSX.utils.book_append_sheet(wb, ws, 'OrdersTemplate');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename="orders_template.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
