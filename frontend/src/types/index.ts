export type UserRole = 'Admin' | 'Manager' | 'Employee';

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  phone?: string;
}

export type PaymentType = 'prepaid' | 'cod';
export type OrderStatus =
  | 'unconfirmed'
  | 'confirmed'
  | 'dispatched'
  | 'delivered'
  | 'failed_delivery'
  | 'cancelled';

export interface Order {
  _id: string;
  orderId: string;
  orderDate: string;
  customerName: string;
  phoneNumber: string;
  orderValue: number;
  paymentType: PaymentType;
  orderStatus: OrderStatus;
  dispatchDate?: string | null;
  expectedDeliveryDate?: string | null;
  deliveryAttemptDate?: string | null;
  assignedEmployee?: User | null;
  hasExceptions: boolean;
  dataCorrectionNeeded: boolean;
  correctionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ExceptionType =
  | 'UNCONFIRMED_DELAY'
  | 'DISPATCH_DELAY'
  | 'SHIPMENT_DELAY'
  | 'FAILED_DELIVERY_ATTEMPT'
  | 'HIGH_VALUE_OVERDUE'
  | 'DATA_CORRECTION_REQUIRED';

export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TaskStatus = 'Open' | 'In Progress' | 'Resolved';

export interface TaskNote {
  _id?: string;
  author: string;
  authorName: string;
  message: string;
  createdAt: string;
}

export interface Task {
  _id: string;
  order: Order | string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  exceptionType: ExceptionType;
  reason: string;
  priority: TaskPriority;
  recommendedAction: string;
  assignedTo?: User | string | null;
  assignedToName: string;
  deadline: string;
  status: TaskStatus;
  notes: TaskNote[];
  resolvedAt?: string | null;
  resolvedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalOrders: number;
  ordersRequiringAttention: number;
  openTasks: number;
  inProgressTasks: number;
  resolvedTasks: number;
  overdueTasks: number;
  highPriorityTasks: number;
  totalExceptions: number;
}

export interface CategoryDistribution {
  category: ExceptionType;
  label: string;
  count: number;
}

export interface EmployeeWorkload {
  employeeId: string;
  employeeName: string;
  openTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  highPriorityTasks: number;
  totalActiveTasks: number;
}

export interface DashboardCharts {
  exceptionsByCategory: CategoryDistribution[];
  employeeWorkload: EmployeeWorkload[];
  priorityDistribution: { priority: string; count: number }[];
}

export interface AuditLog {
  _id: string;
  action: string;
  entityType: string;
  entityId: string;
  orderId?: string | null;
  performedByName: string;
  performedByRole: string;
  details: string;
  previousValue?: any;
  newValue?: any;
  timestamp: string;
}

export interface RuleConfig {
  _id: string;
  unconfirmedHoursThreshold: number;
  dispatchDelayHoursThreshold: number;
  highValueThreshold: number;
  unconfirmedDeadlineHours: number;
  dispatchDelayDeadlineHours: number;
  shipmentDelayDeadlineHours: number;
  failedDeliveryDeadlineHours: number;
  highValueDeadlineHours: number;
}
