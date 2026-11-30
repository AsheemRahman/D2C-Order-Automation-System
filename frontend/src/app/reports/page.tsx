'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import { Task, User } from '../../types';
import {
  FileSpreadsheet,
  Download,
  Filter,
  RefreshCw,
  AlertTriangle,
  Clock,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import { formatDateSafe } from '../../lib/utils';
import { toast } from 'sonner';

export default function ReportsPage() {
  const [reportType, setReportType] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedEmployee, setSelectedEmployee] = useState('all');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = { reportType };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (selectedPriority !== 'all') params.priority = selectedPriority;
      if (selectedEmployee !== 'all') params.employee = selectedEmployee;

      const [repRes, empRes] = await Promise.all([
        api.get('/reports/daily', { params }),
        api.get('/auth/employees'),
      ]);

      setTasks(repRes.data.data);
      setEmployees(empRes.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, [reportType, startDate, endDate, selectedPriority, selectedEmployee]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      const params: Record<string, string> = { reportType };
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (selectedPriority !== 'all') params.priority = selectedPriority;
      if (selectedEmployee !== 'all') params.employee = selectedEmployee;

      const res = await api.get('/reports/export', {
        params,
        responseType: 'blob',
      });

      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `exception_report_${reportType}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV Report exported successfully!');
    } catch (err: any) {
      toast.error('Failed to export CSV report');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Daily Exception Reports & Export
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Comprehensive SLA reporting and audit exports ({tasks.length} matching exceptions)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              onClick={handleExportCsv}
              disabled={isExporting || tasks.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 rounded-lg text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition shadow-2xs shadow-emerald-600/30"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Generating CSV...' : 'Download CSV Report'}</span>
            </button>
          </div>
        </div>

        {/* Report Selector Tabs */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap gap-1">
          {[
            { id: 'all', label: 'All Exceptions' },
            { id: 'new', label: 'New Exceptions (Last 24h)' },
            { id: 'unresolved', label: 'Unresolved Exceptions' },
            { id: 'overdue', label: 'Overdue SLA Breaches' },
            { id: 'high_priority', label: 'High Priority Cases' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setReportType(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                reportType === tab.id
                  ? 'bg-emerald-600 text-white shadow-2xs shadow-emerald-600/20'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Controls */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Employee Filter</label>
              <select
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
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
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:bg-white focus:outline-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Report Results Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Exception Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Assigned Employee</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Recommended Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <p className="mt-2 text-xs">Generating report from database...</p>
                    </td>
                  </tr>
                ) : tasks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No records match the current report criteria.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => (
                    <tr key={task._id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-semibold text-emerald-700">{task.orderId}</td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900 block">{task.customerName}</span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {task.customerPhone}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold">
                          {task.exceptionType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            task.priority === 'High'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium">{task.assignedToName}</td>
                      <td className="py-3 px-4 font-medium">
                        {formatDateSafe(task.deadline, 'dd MMM yyyy, HH:mm')}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            task.status === 'Resolved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {task.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-xs text-xs text-slate-600 truncate">
                        {task.recommendedAction}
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
