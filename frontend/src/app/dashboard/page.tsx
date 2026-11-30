'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import { DashboardStats, DashboardCharts, Task, User } from '../../types';
import {
  Package,
  AlertTriangle,
  Clock,
  CheckCircle2,
  AlertOctagon,
  Flame,
  Filter,
  RefreshCw,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { formatDateSafe } from '../../lib/utils';
import { toast } from 'sonner';

const CHART_COLORS = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899', '#10b981'];

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [charts, setCharts] = useState<DashboardCharts | null>(null);
  const [immediateActions, setImmediateActions] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedEmployee, setSelectedEmployee] = useState('all');
  const [selectedException, setSelectedException] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (selectedEmployee !== 'all') params.employee = selectedEmployee;
      if (selectedException !== 'all') params.exceptionType = selectedException;
      if (selectedPriority !== 'all') params.priority = selectedPriority;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [statsRes, chartsRes, urgentRes, empRes] = await Promise.all([
        api.get('/dashboard/stats', { params }),
        api.get('/dashboard/charts', { params }),
        api.get('/dashboard/immediate-actions'),
        api.get('/auth/employees'),
      ]);

      setStats(statsRes.data.data);
      setCharts(chartsRes.data.data);
      setImmediateActions(urgentRes.data.data);
      setEmployees(empRes.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [selectedEmployee, selectedException, selectedPriority, startDate, endDate]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  return (
    <AppLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header with Title and Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Operational Command Center
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Real-time order SLA monitoring, automated exception detection & staff workload
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchDashboardData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Metrics</span>
            </button>
            <Link
              href="/imports"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 rounded-lg text-xs font-semibold text-white hover:bg-emerald-700 transition shadow-2xs shadow-emerald-600/30"
            >
              <span>+ Import Orders</span>
            </Link>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center gap-2 mb-3 text-xs font-semibold text-slate-700 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 text-emerald-600" />
            <span>Multi-Dimensional Filters</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Employee</label>
              <select
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Employees</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.name} ({e.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Exception Type</label>
              <select
                value={selectedException}
                onChange={(e) => setSelectedException(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Exceptions</option>
                <option value="UNCONFIRMED_DELAY">Unconfirmed (&gt;2h)</option>
                <option value="DISPATCH_DELAY">Dispatch Delay (&gt;24h)</option>
                <option value="SHIPMENT_DELAY">Shipment Delay</option>
                <option value="FAILED_DELIVERY_ATTEMPT">Failed Delivery (NDR)</option>
                <option value="HIGH_VALUE_OVERDUE">High-Value Overdue</option>
                <option value="DATA_CORRECTION_REQUIRED">Data Correction Needed</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Priority</label>
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
              </input>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
              </input>
            </div>
          </div>
        </div>

        {/* Metric KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Total Orders</span>
              <Package className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold text-slate-900">{stats?.totalOrders ?? '—'}</div>
            <span className="text-[11px] text-slate-500">In database</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-rose-200 shadow-2xs bg-rose-50/20">
            <div className="flex items-center justify-between text-rose-600 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Need Attention</span>
              <AlertTriangle className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-2xl font-bold text-rose-700">
              {stats?.ordersRequiringAttention ?? '—'}
            </div>
            <span className="text-[11px] text-rose-600 font-medium">Orders with exceptions</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-2xs bg-amber-50/20">
            <div className="flex items-center justify-between text-amber-600 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Open Tasks</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-amber-700">{stats?.openTasks ?? '—'}</div>
            <span className="text-[11px] text-amber-600 font-medium">Awaiting action</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-red-300 shadow-2xs bg-red-50/40">
            <div className="flex items-center justify-between text-red-600 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Overdue Tasks</span>
              <AlertOctagon className="w-4 h-4 text-red-600" />
            </div>
            <div className="text-2xl font-bold text-red-700">{stats?.overdueTasks ?? '—'}</div>
            <span className="text-[11px] text-red-600 font-medium">Breached SLA deadline</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-orange-200 shadow-2xs bg-orange-50/20">
            <div className="flex items-center justify-between text-orange-600 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">High Priority</span>
              <Flame className="w-4 h-4 text-orange-500" />
            </div>
            <div className="text-2xl font-bold text-orange-700">
              {stats?.highPriorityTasks ?? '—'}
            </div>
            <span className="text-[11px] text-orange-600 font-medium">Urgent resolution</span>
          </div>

          <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs bg-emerald-50/20">
            <div className="flex items-center justify-between text-emerald-600 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">Resolved</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-emerald-700">{stats?.resolvedTasks ?? '—'}</div>
            <span className="text-[11px] text-emerald-600 font-medium">Completed follow-ups</span>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Exceptions by Category */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Exceptions by Category</h3>
                <p className="text-xs text-slate-500">Distribution across automated rule violations</p>
              </div>
            </div>
            <div className="h-64 w-full">
              {charts && charts.exceptionsByCategory.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.exceptionsByCategory}
                    margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      angle={-20}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} name="Count" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No exception data available
                </div>
              )}
            </div>
          </div>

          {/* Employee Pending Tasks Workload */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Employee-wise Pending Tasks</h3>
                <p className="text-xs text-slate-500">Active tasks requiring employee resolution</p>
              </div>
              <Link href="/employees" className="text-xs text-emerald-600 hover:underline font-medium">
                View Full Workload &rarr;
              </Link>
            </div>
            <div className="h-64 w-full">
              {charts && charts.employeeWorkload.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={charts.employeeWorkload}
                    margin={{ top: 10, right: 10, left: -20, bottom: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="employeeName" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="openTasks" stackId="a" fill="#f59e0b" name="Open" />
                    <Bar dataKey="inProgressTasks" stackId="a" fill="#3b82f6" name="In Progress" />
                    <Bar dataKey="overdueTasks" fill="#ef4444" name="Overdue" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No employee workload data available
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Immediate Action Queue (High-Priority / Overdue Cases) */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                Immediate Action Queue (High-Priority & Overdue Cases)
              </h3>
            </div>
            <Link
              href="/tasks?priority=High"
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
            >
              <span>View All Urgent Tasks</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Exception Type</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Recommended Action</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {immediateActions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No high-priority or overdue exceptions pending! All operations are on schedule.
                    </td>
                  </tr>
                ) : (
                  immediateActions.map((task) => (
                    <tr key={task._id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-semibold text-emerald-700">
                        <Link href={`/orders/${task.orderId}`} className="hover:underline">
                          {task.orderId}
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{task.customerName}</td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                          {task.exceptionType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200">
                          {task.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium">{task.assignedToName}</td>
                      <td className="py-3 px-4 font-medium text-rose-600">
                        {formatDateSafe(task.deadline, 'dd MMM, HH:mm')}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-slate-600">
                        {task.recommendedAction}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/tasks?search=${task.orderId}`}
                          className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-semibold"
                        >
                          <span>Manage</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
