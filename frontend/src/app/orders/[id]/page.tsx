'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '../../../components/layout/AppLayout';
import { api } from '../../../lib/api';
import { Order, Task } from '../../../types';
import {
  ArrowLeft,
  Package,
  Calendar,
  User as UserIcon,
  Phone,
  CreditCard,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Save,
} from 'lucide-react';
import { formatINR, formatDateSafe } from '../../../lib/utils';
import { toast } from 'sonner';

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params?.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  // Edit fields
  const [orderStatus, setOrderStatus] = useState('');
  const [dispatchDate, setDispatchDate] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');

  const fetchOrder = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(`/orders/${orderId}`);
      const data: Order = res.data.data.order;
      setOrder(data);
      setTasks(res.data.data.tasks || []);

      setOrderStatus(data.orderStatus);
      setDispatchDate(data.dispatchDate ? data.dispatchDate.substring(0, 10) : '');
      setExpectedDeliveryDate(
        data.expectedDeliveryDate ? data.expectedDeliveryDate.substring(0, 10) : ''
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load order details');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) {
      fetchOrder();
    }
  }, [orderId, fetchOrder]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await api.patch(`/orders/${orderId}`, {
        orderStatus,
        dispatchDate: dispatchDate || null,
        expectedDeliveryDate: expectedDeliveryDate || null,
      });

      toast.success('Order updated successfully! Rules re-evaluated.');
      fetchOrder();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update order');
    } finally {
      setIsUpdating(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="py-20 flex flex-col items-center justify-center">
          <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="mt-2 text-xs text-slate-500">Loading order records...</p>
        </div>
      </AppLayout>
    );
  }

  if (!order) {
    return (
      <AppLayout>
        <div className="py-16 text-center">
          <h2 className="text-base font-bold text-slate-900">Order Not Found</h2>
          <p className="text-xs text-slate-500 mt-1">
            Could not find an order matching identifier "{orderId}".
          </p>
          <Link
            href="/orders"
            className="mt-4 inline-flex items-center gap-1.5 text-xs text-emerald-600 font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Orders</span>
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2">
          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Orders</span>
          </Link>
        </div>

        {/* Order Header Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{order.orderId}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                  {order.paymentType}
                </span>
                {order.hasExceptions && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Exceptions Active</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Ordered on {formatDateSafe(order.orderDate, 'dd MMMM yyyy, HH:mm')}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <span className="text-xs text-slate-400 block uppercase font-medium">Order Value</span>
              <span className="text-2xl font-bold text-slate-900">{formatINR(order.orderValue)}</span>
            </div>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Customer Name
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <UserIcon className="w-4 h-4 text-emerald-600" />
                <span>{order.customerName}</span>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Contact Phone
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Phone className="w-4 h-4 text-emerald-600" />
                <span>{order.phoneNumber}</span>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Dispatch Date
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Truck className="w-4 h-4 text-emerald-600" />
                <span>{formatDateSafe(order.dispatchDate, 'dd MMM yyyy')}</span>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                Expected Delivery
              </span>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Calendar className="w-4 h-4 text-emerald-600" />
                <span>{formatDateSafe(order.expectedDeliveryDate, 'dd MMM yyyy')}</span>
              </div>
            </div>
          </div>

          {/* Data Correction Notice if applicable */}
          {order.dataCorrectionNeeded && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Logistics Data Correction Required: </span>
                <span>{order.correctionReason}</span>
              </div>
            </div>
          )}
        </div>

        {/* Update Order Information Form */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Update Order Lifecycle & Logistics</h3>
          <p className="text-xs text-slate-500 mb-4">
            Modifying status or dispatch dates triggers real-time re-evaluation of automated follow-up rules.
          </p>

          <form onSubmit={handleUpdate} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Order Status</label>
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="unconfirmed">Unconfirmed</option>
                <option value="confirmed">Confirmed</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
                <option value="failed_delivery">Failed Delivery</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dispatch Date</label>
              <input
                type="date"
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Delivery Date</label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
              />
            </div>

            <div className="sm:col-span-3 pt-2">
              <button
                type="submit"
                disabled={isUpdating}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 rounded-lg text-xs font-semibold text-white hover:bg-emerald-700 transition shadow-2xs shadow-emerald-600/30 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isUpdating ? 'Saving Changes...' : 'Save & Re-evaluate Rules'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Linked Exception Tasks */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-200 bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-900">
              Linked Follow-up Tasks & SLA Exceptions ({tasks.length})
            </h3>
          </div>

          <div className="divide-y divide-slate-100">
            {tasks.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No exceptions or follow-up tasks currently flagged for this order.
              </div>
            ) : (
              tasks.map((task) => (
                <div key={task._id} className="p-4 sm:px-6 hover:bg-slate-50/50 transition">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded">
                        {task.exceptionType}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          task.priority === 'High'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {task.priority} Priority
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          task.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : task.status === 'In Progress'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {task.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500">
                      <span>Assigned to: </span>
                      <span className="font-semibold text-slate-800">{task.assignedToName}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 mt-2 font-medium">{task.reason}</p>
                  <p className="text-xs text-emerald-700 mt-1 bg-emerald-50/50 p-2 rounded-lg border border-emerald-100">
                    <span className="font-bold">Recommended Action: </span>
                    {task.recommendedAction}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Deadline: {formatDateSafe(task.deadline, 'dd MMM yyyy, HH:mm')}</span>
                    <Link
                      href={`/tasks?search=${order.orderId}`}
                      className="font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
                    >
                      Manage Task in Workflow &rarr;
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
