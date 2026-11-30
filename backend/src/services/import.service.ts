import * as XLSX from 'xlsx';
import { isValid, parse, parseISO } from 'date-fns';
import { Order, IOrder, PaymentType, OrderStatus } from '../models/Order';
import { User } from '../models/User';
import { ImportBatch } from '../models/ImportBatch';
import { logAuditEvent } from './audit.service';
import { evaluateOrderRules } from './ruleEngine.service';
import { IUser } from '../models/User';

export interface ParsedRowResult {
  rowNumber: number;
  orderId?: string;
  orderDate?: Date;
  customerName?: string;
  phoneNumber?: string;
  orderValue?: number;
  paymentType?: PaymentType;
  orderStatus?: OrderStatus;
  dispatchDate?: Date | null;
  expectedDeliveryDate?: Date | null;
  assignedEmployeeName?: string;
  assignedEmployeeId?: any;
  isValid: boolean;
  errors: string[];
  raw: Record<string, any>;
}

export interface IngestionPreviewResult {
  fileName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  validRows: ParsedRowResult[];
  invalidRows: ParsedRowResult[];
}

// Flexible date parsing supporting multiple formats + Excel serial numbers
export const parseFlexDate = (val: any): Date | null => {
  if (!val) return null;
  if (val instanceof Date && isValid(val)) return val;

  // If Excel numeric serial date (e.g. 45585)
  if (typeof val === 'number') {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const ms = excelEpoch.getTime() + val * 86400000;
    const d = new Date(ms);
    return isValid(d) ? d : null;
  }

  const str = String(val).trim();
  if (!str) return null;

  // Try ISO parse
  const isoParsed = parseISO(str);
  if (isValid(isoParsed) && !isNaN(isoParsed.getTime())) return isoParsed;

  // Try Native Date constructor
  const nativeParsed = new Date(str);
  if (isValid(nativeParsed) && !isNaN(nativeParsed.getTime())) return nativeParsed;

  // Common Indian & standard date formats
  const formats = [
    'dd/MM/yyyy',
    'dd-MM-yyyy',
    'yyyy-MM-dd',
    'MM/dd/yyyy',
    'dd/MM/yyyy HH:mm',
    'yyyy-MM-dd HH:mm:ss',
    'dd-MMM-yyyy',
  ];

  for (const fmt of formats) {
    try {
      const p = parse(str, fmt, new Date());
      if (isValid(p) && !isNaN(p.getTime())) return p;
    } catch {
      // continue trying
    }
  }

  return null;
};

// Normalize column names
const normalizeKey = (key: string): string => {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
};

export const parseFileBuffer = async (
  buffer: Buffer,
  fileName: string
): Promise<IngestionPreviewResult> => {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Uploaded spreadsheet does not contain any sheets.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (rawRows.length === 0) {
    throw new Error('The uploaded file is empty.');
  }

  // Pre-fetch all active employees for name matching
  const allUsers = await User.find({ isActive: true }).select('_id name email');
  const userMap = new Map<string, any>();
  allUsers.forEach((u) => {
    userMap.set(u.name.toLowerCase().trim(), u._id);
    userMap.set(u.email.toLowerCase().trim(), u._id);
  });

  const parsedResults: ParsedRowResult[] = [];
  const seenOrderIdsInFile = new Set<string>();
  const orderIdsToCheck: string[] = [];

  // First pass: extract and collect order IDs
  rawRows.forEach((row) => {
    let orderId = '';
    for (const [key, val] of Object.entries(row)) {
      const norm = normalizeKey(key);
      if (norm === 'orderid' || norm === 'orderno' || norm === 'id') {
        orderId = String(val).trim().toUpperCase();
        break;
      }
    }
    if (orderId) orderIdsToCheck.push(orderId);
  });

  // Query DB for existing duplicate order IDs
  const existingOrders = await Order.find({ orderId: { $in: orderIdsToCheck } }).select('orderId');
  const existingOrderIdsSet = new Set(existingOrders.map((o) => o.orderId.toUpperCase()));

  // Second pass: validate each row
  rawRows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // +1 for 0-index, +1 for header row
    const errors: string[] = [];

    // Map headers dynamically
    let orderId = '';
    let orderDateRaw: any = null;
    let customerName = '';
    let phoneNumber = '';
    let orderValueRaw: any = null;
    let paymentTypeRaw = '';
    let orderStatusRaw = '';
    let dispatchDateRaw: any = null;
    let expectedDeliveryDateRaw: any = null;
    let assignedEmployeeRaw = '';

    for (const [key, val] of Object.entries(rawRow)) {
      const norm = normalizeKey(key);
      if (norm === 'orderid' || norm === 'orderno' || norm === 'id') orderId = String(val).trim().toUpperCase();
      else if (norm === 'orderdate' || norm === 'date') orderDateRaw = val;
      else if (norm === 'customername' || norm === 'customer' || norm === 'client') customerName = String(val).trim();
      else if (norm === 'phonenumber' || norm === 'phone' || norm === 'mobile' || norm === 'contact')
        phoneNumber = String(val).trim();
      else if (norm === 'ordervalue' || norm === 'value' || norm === 'amount' || norm === 'total')
        orderValueRaw = val;
      else if (norm === 'paymenttype' || norm === 'paymentmode' || norm === 'payment')
        paymentTypeRaw = String(val).trim().toLowerCase();
      else if (norm === 'orderstatus' || norm === 'status')
        orderStatusRaw = String(val).trim().toLowerCase();
      else if (norm === 'dispatchdate' || norm === 'dispatcheddate') dispatchDateRaw = val;
      else if (norm === 'expecteddeliverydate' || norm === 'expecteddelivery' || norm === 'edd')
        expectedDeliveryDateRaw = val;
      else if (norm === 'assignedemployee' || norm === 'employee' || norm === 'assignee')
        assignedEmployeeRaw = String(val).trim();
    }

    // 1. Mandatory Order ID validation
    if (!orderId) {
      errors.push('Order ID is mandatory');
    } else {
      if (seenOrderIdsInFile.has(orderId)) {
        errors.push(`Duplicate Order ID '${orderId}' within this file`);
      } else {
        seenOrderIdsInFile.add(orderId);
      }

      if (existingOrderIdsSet.has(orderId)) {
        errors.push(`Order ID '${orderId}' already exists in the database`);
      }
    }

    // 2. Mandatory Customer Name
    if (!customerName) {
      errors.push('Customer Name is mandatory');
    }

    // 3. Mandatory Phone Number
    if (!phoneNumber) {
      errors.push('Phone Number is mandatory');
    } else {
      const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
      if (cleanPhone.length < 10) {
        errors.push('Phone Number must contain at least 10 digits');
      }
    }

    // 4. Mandatory Order Date
    let parsedOrderDate: Date | null = null;
    if (!orderDateRaw) {
      errors.push('Order Date is mandatory');
    } else {
      parsedOrderDate = parseFlexDate(orderDateRaw);
      if (!parsedOrderDate) {
        errors.push(`Invalid Order Date format: '${orderDateRaw}'`);
      }
    }

    // 5. Mandatory Order Value
    let parsedOrderValue: number | undefined;
    if (orderValueRaw === '' || orderValueRaw === null || orderValueRaw === undefined) {
      errors.push('Order Value is mandatory');
    } else {
      parsedOrderValue = Number(String(orderValueRaw).replace(/[^0-9.-]+/g, ''));
      if (isNaN(parsedOrderValue) || parsedOrderValue < 0) {
        errors.push(`Invalid Order Value: '${orderValueRaw}'`);
      }
    }

    // 6. Mandatory Payment Type
    let normalizedPaymentType: PaymentType | undefined;
    if (!paymentTypeRaw) {
      errors.push('Payment Type is mandatory (prepaid or cod)');
    } else {
      const pt = paymentTypeRaw.toLowerCase().replace(/[^a-z]/g, '');
      if (pt === 'prepaid' || pt === 'online') {
        normalizedPaymentType = 'prepaid';
      } else if (pt === 'cod' || pt === 'cashondelivery') {
        normalizedPaymentType = 'cod';
      } else {
        errors.push(`Invalid Payment Type '${paymentTypeRaw}'. Must be 'prepaid' or 'cod'`);
      }
    }

    // 7. Mandatory Order Status
    let normalizedOrderStatus: OrderStatus | undefined;
    if (!orderStatusRaw) {
      errors.push('Order Status is mandatory');
    } else {
      const cleanStatus = orderStatusRaw.toLowerCase().replace(/[\s-_]/g, '');
      const validStatuses: Record<string, OrderStatus> = {
        unconfirmed: 'unconfirmed',
        pending: 'unconfirmed',
        confirmed: 'confirmed',
        dispatched: 'dispatched',
        shipped: 'dispatched',
        delivered: 'delivered',
        faileddelivery: 'failed_delivery',
        failed: 'failed_delivery',
        undelivered: 'failed_delivery',
        ndr: 'failed_delivery',
        cancelled: 'cancelled',
      };

      if (validStatuses[cleanStatus]) {
        normalizedOrderStatus = validStatuses[cleanStatus];
      } else {
        errors.push(
          `Invalid Order Status '${orderStatusRaw}'. Expected: unconfirmed, confirmed, dispatched, delivered, failed_delivery, or cancelled`
        );
      }
    }

    // Optional Dispatch Date validation
    let parsedDispatchDate: Date | null = null;
    if (dispatchDateRaw) {
      parsedDispatchDate = parseFlexDate(dispatchDateRaw);
      if (!parsedDispatchDate) {
        errors.push(`Invalid Dispatch Date format: '${dispatchDateRaw}'`);
      }
    }

    // Optional Expected Delivery Date validation
    let parsedExpectedDeliveryDate: Date | null = null;
    if (expectedDeliveryDateRaw) {
      parsedExpectedDeliveryDate = parseFlexDate(expectedDeliveryDateRaw);
      if (!parsedExpectedDeliveryDate) {
        errors.push(`Invalid Expected Delivery Date format: '${expectedDeliveryDateRaw}'`);
      }
    }

    // Match Assigned Employee if provided
    let assignedEmployeeId = null;
    if (assignedEmployeeRaw) {
      const match = userMap.get(assignedEmployeeRaw.toLowerCase().trim());
      if (match) {
        assignedEmployeeId = match;
      }
    }

    const isValidRow = errors.length === 0;

    parsedResults.push({
      rowNumber,
      orderId,
      orderDate: parsedOrderDate || undefined,
      customerName,
      phoneNumber,
      orderValue: parsedOrderValue,
      paymentType: normalizedPaymentType,
      orderStatus: normalizedOrderStatus,
      dispatchDate: parsedDispatchDate,
      expectedDeliveryDate: parsedExpectedDeliveryDate,
      assignedEmployeeName: assignedEmployeeRaw,
      assignedEmployeeId,
      isValid: isValidRow,
      errors,
      raw: rawRow,
    });
  });

  const validRows = parsedResults.filter((r) => r.isValid);
  const invalidRows = parsedResults.filter((r) => !r.isValid);

  return {
    fileName,
    totalRows: parsedResults.length,
    validCount: validRows.length,
    invalidCount: invalidRows.length,
    validRows,
    invalidRows,
  };
};

export const commitImport = async (
  previewData: IngestionPreviewResult,
  currentUser: IUser
): Promise<{ batchId: string; importedCount: number; exceptionsGenerated: number }> => {
  if (previewData.validRows.length === 0) {
    throw new Error('No valid rows available to import.');
  }

  // 1. Create ImportBatch record
  const batch = await ImportBatch.create({
    fileName: previewData.fileName,
    totalRows: previewData.totalRows,
    validRows: previewData.validCount,
    invalidRows: previewData.invalidCount,
    errorSummary: previewData.invalidRows.map((r) => ({
      rowNumber: r.rowNumber,
      orderId: r.orderId,
      errors: r.errors,
    })),
    uploadedBy: currentUser._id,
    uploadedByName: currentUser.name,
  });

  // 2. Prepare bulk order operations
  const orderDocs = previewData.validRows.map((row) => ({
    orderId: row.orderId!,
    orderDate: row.orderDate!,
    customerName: row.customerName!,
    phoneNumber: row.phoneNumber!,
    orderValue: row.orderValue!,
    paymentType: row.paymentType!,
    orderStatus: row.orderStatus!,
    dispatchDate: row.dispatchDate || null,
    expectedDeliveryDate: row.expectedDeliveryDate || null,
    assignedEmployee: row.assignedEmployeeId || null,
    importBatchId: batch._id,
    hasExceptions: false,
    dataCorrectionNeeded: false,
  }));

  const insertedOrders = await Order.insertMany(orderDocs, { ordered: false });

  // 3. Trigger Rule Engine on all newly imported orders
  let exceptionsCount = 0;
  for (const order of insertedOrders) {
    const generated = await evaluateOrderRules(order, currentUser);
    exceptionsCount += generated.length;
  }

  // 4. Audit Log
  await logAuditEvent({
    action: 'IMPORT_BATCH',
    entityType: 'ImportBatch',
    entityId: batch._id.toString(),
    user: currentUser,
    details: `Imported file '${previewData.fileName}'. Total: ${previewData.totalRows}, Valid: ${previewData.validCount}, Invalid: ${previewData.invalidCount}, Exceptions Generated: ${exceptionsCount}`,
  });

  return {
    batchId: batch._id.toString(),
    importedCount: insertedOrders.length,
    exceptionsGenerated: exceptionsCount,
  };
};
