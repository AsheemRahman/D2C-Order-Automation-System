'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  Users,
  AlertTriangle,
  Clock,
  CheckCircle2,
  RefreshCw,
  ArrowRightLeft,
  X,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';

interface WorkloadItem {
  employee: {
    id: string;
    name: string;
    email: string;
    role: string;
    department: string;
    phone?: string;
  };
  totalAssigned: number;
  openTasks: number;
  inProgressTasks: number;
  resolvedTasks: number;
  overdueTasks: number;
  highPriorityTasks: number;
  activeTasks: number;
}

export default function EmployeesPage() {
  const { isManager } = useAuth();
  const [workloads, setWorkloads] = useState<WorkloadItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Bulk Reassignment Modal
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [fromEmpId, setFromEmpId] = useState('');
  const [toEmpId, setToEmpId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchWorkloads = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/employees/workload');
      setWorkloads(res.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load employee workloads');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWorkloads();
  }, [fetchWorkloads]);

  const handleBulkReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromEmpId || !toEmpId) {
      toast.error('Please select both source and target employees.');
      return;
    }
    if (fromEmpId === toEmpId) {
      toast.error('Source and target employees must be different.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post('/employees/reassign', {
        fromEmployeeId: fromEmpId,
        toEmployeeId: toEmpId,
      });

      toast.success(res.data.message || 'Tasks reassigned successfully!');
      setBulkModalOpen(false);
      setFromEmpId('');
      setToEmpId('');
      fetchWorkloads();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reassign tasks');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Employee Workload Management
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Monitor team capacity, SLA compliance and balance task distributions across staff
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchWorkloads}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {isManager && (
              <button
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 rounded-lg text-xs font-semibold text-white hover:bg-emerald-700 transition shadow-2xs shadow-emerald-600/30"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Bulk Reassign Workload</span>
              </button>
            )}
          </div>
        </div>

        {/* Workload Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {workloads.map((item) => (
            <div
              key={item.employee.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-sm">
                      {item.employee.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{item.employee.name}</h3>
                      <p className="text-xs text-slate-400">{item.employee.department || item.employee.role}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      item.activeTasks > 10
                        ? 'bg-rose-100 text-rose-700'
                        : item.activeTasks > 5
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {item.activeTasks} Active
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-5 text-center">
                  <div className="bg-amber-50/60 p-2.5 rounded-xl border border-amber-100">
                    <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">
                      Open
                    </span>
                    <span className="text-base font-bold text-amber-800">{item.openTasks}</span>
                  </div>

                  <div className="bg-blue-50/60 p-2.5 rounded-xl border border-blue-100">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider block">
                      Progress
                    </span>
                    <span className="text-base font-bold text-blue-800">{item.inProgressTasks}</span>
                  </div>

                  <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider block">
                      Resolved
                    </span>
                    <span className="text-base font-bold text-emerald-800">{item.resolvedTasks}</span>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      <span>Overdue SLA Breaches:</span>
                    </span>
                    <span className="font-bold text-rose-600">{item.overdueTasks}</span>
                  </div>

                  <div className="flex justify-between items-center text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span>High-Priority Tasks:</span>
                    </span>
                    <span className="font-bold text-amber-700">{item.highPriorityTasks}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bulk Reassign Modal */}
        {bulkModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Bulk Reassign Open Workload</h3>
                <button
                  onClick={() => setBulkModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-500 mt-2 mb-4">
                Redistribute all pending (Open and In-Progress) follow-up tasks from one employee to another.
              </p>

              <form onSubmit={handleBulkReassign} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Source Employee (From)
                  </label>
                  <select
                    required
                    value={fromEmpId}
                    onChange={(e) => setFromEmpId(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  >
                    <option value="">-- Select Source Employee --</option>
                    {workloads.map((w) => (
                      <option key={w.employee.id} value={w.employee.id}>
                        {w.employee.name} ({w.activeTasks} active tasks)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Employee (To)
                  </label>
                  <select
                    required
                    value={toEmpId}
                    onChange={(e) => setToEmpId(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  >
                    <option value="">-- Select Target Employee --</option>
                    {workloads.map((w) => (
                      <option key={w.employee.id} value={w.employee.id}>
                        {w.employee.name} ({w.activeTasks} active tasks)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBulkModalOpen(false)}
                    className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !fromEmpId || !toEmpId}
                    className="flex-1 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                  >
                    {isSubmitting ? 'Transferring...' : 'Execute Reassignment'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
