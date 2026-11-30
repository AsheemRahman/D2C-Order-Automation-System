'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import { Task, User, TaskStatus } from '../../types';
import { useAuth } from '../../lib/auth-context';
import {
  Search,
  Filter,
  AlertTriangle,
  Clock,
  CheckCircle2,
  UserCheck,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Flame,
  X,
  Send,
  AlertOctagon,
} from 'lucide-react';
import { formatDateSafe } from '../../lib/utils';
import { toast } from 'sonner';

export default function TasksPage() {
  const { user, isManager } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [exceptionFilter, setExceptionFilter] = useState('all');
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTasks, setTotalTasks] = useState(0);

  // Reassignment Modal State
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [targetEmployeeId, setTargetEmployeeId] = useState('');
  const [isReassigning, setIsReassigning] = useState(false);

  // Notes Modal State
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [newNoteMessage, setNewNoteMessage] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, any> = {
        page,
        limit: 15,
      };
      if (search) params.search = search;
      if (statusFilter !== 'all') params.status = statusFilter;
      if (priorityFilter !== 'all') params.priority = priorityFilter;
      if (exceptionFilter !== 'all') params.exceptionType = exceptionFilter;
      if (employeeFilter !== 'all') params.assignedTo = employeeFilter;
      if (overdueOnly) params.isOverdue = 'true';

      const [taskRes, empRes] = await Promise.all([
        api.get('/tasks', { params }),
        api.get('/auth/employees'),
      ]);

      setTasks(taskRes.data.data);
      setTotalPages(taskRes.data.pagination.totalPages);
      setTotalTasks(taskRes.data.pagination.total);
      setEmployees(empRes.data.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch tasks');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, priorityFilter, exceptionFilter, employeeFilter, overdueOnly]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    try {
      await api.patch(`/tasks/${taskId}/status`, {
        status: newStatus,
        resolutionNote: `Status updated to ${newStatus} by ${user?.name}`,
      });
      toast.success(`Task status updated to ${newStatus}`);
      fetchTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update task status');
    }
  };

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !targetEmployeeId) return;

    setIsReassigning(true);
    try {
      const res = await api.patch(`/tasks/${selectedTask._id}/assign`, {
        employeeId: targetEmployeeId,
      });
      toast.success(res.data.message || 'Task reassigned successfully!');
      setReassignModalOpen(false);
      setSelectedTask(null);
      fetchTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reassign task');
    } finally {
      setIsReassigning(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !newNoteMessage.trim()) return;

    setIsAddingNote(true);
    try {
      const res = await api.post(`/tasks/${selectedTask._id}/notes`, {
        message: newNoteMessage.trim(),
      });
      toast.success('Internal note appended');
      setNewNoteMessage('');
      setSelectedTask(res.data.data);
      fetchTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add note');
    } finally {
      setIsAddingNote(false);
    }
  };

  const isTaskOverdue = (task: Task) => {
    return task.status !== 'Resolved' && new Date(task.deadline) < new Date();
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Task & Exception Management
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Automated follow-up queue, employee assignments and resolution tracking ({totalTasks} total tasks)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOverdueOnly(!overdueOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                overdueOnly
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs shadow-rose-600/30'
                  : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
              }`}
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>{overdueOnly ? 'Showing Overdue Only' : 'Filter Overdue SLA'}</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by Order ID, Customer name or Reason..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  setPage(1);
                }}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Priorities</option>
                <option value="High">High Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="Low">Low Priority</option>
              </select>

              <select
                value={employeeFilter}
                onChange={(e) => {
                  setEmployeeFilter(e.target.value);
                  setPage(1);
                }}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:bg-white focus:outline-emerald-500"
              >
                <option value="all">All Employees</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setExceptionFilter('all');
                  setEmployeeFilter('all');
                  setOverdueOnly(false);
                  setPage(1);
                }}
                className="text-xs px-3 py-2 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Tasks Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Order & Customer</th>
                  <th className="py-3 px-4">Exception Reason</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Recommended Action</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <p className="mt-2 text-xs">Loading task records from database...</p>
                    </td>
                  </tr>
                ) : tasks.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No follow-up tasks match the current filters.
                    </td>
                  </tr>
                ) : (
                  tasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    return (
                      <tr
                        key={task._id}
                        className={`hover:bg-slate-50/80 transition ${
                          overdue ? 'bg-rose-50/20' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <Link
                            href={`/orders/${task.orderId}`}
                            className="font-bold text-emerald-700 hover:underline block"
                          >
                            {task.orderId}
                          </Link>
                          <span className="text-slate-900 font-medium block">{task.customerName}</span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {task.customerPhone}
                          </span>
                        </td>

                        <td className="py-3 px-4 max-w-xs">
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-bold block w-fit mb-1">
                            {task.exceptionType}
                          </span>
                          <p className="text-slate-700 font-medium text-xs leading-relaxed">
                            {task.reason}
                          </p>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                              task.priority === 'High'
                                ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                : task.priority === 'Medium'
                                ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            {task.priority === 'High' && <Flame className="w-3 h-3 text-rose-500" />}
                            <span>{task.priority}</span>
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-slate-800">{task.assignedToName}</span>
                            {isManager && (
                              <button
                                onClick={() => {
                                  setSelectedTask(task);
                                  setTargetEmployeeId(
                                    typeof task.assignedTo === 'object' && task.assignedTo
                                      ? (task.assignedTo as any)._id
                                      : ''
                                  );
                                  setReassignModalOpen(true);
                                }}
                                title="Reassign Employee"
                                className="text-slate-400 hover:text-emerald-700 p-0.5 rounded"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span
                            className={`font-semibold block ${
                              overdue ? 'text-rose-600' : 'text-slate-700'
                            }`}
                          >
                            {formatDateSafe(task.deadline, 'dd MMM, HH:mm')}
                          </span>
                          {overdue && (
                            <span className="text-[10px] text-rose-600 font-bold uppercase tracking-wider bg-rose-100 px-1.5 py-0.2 rounded inline-block mt-0.5">
                              SLA Breached
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <select
                            value={task.status}
                            onChange={(e) =>
                              handleStatusChange(task._id, e.target.value as TaskStatus)
                            }
                            className={`text-xs font-semibold px-2 py-1 rounded-lg border focus:outline-none ${
                              task.status === 'Resolved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : task.status === 'In Progress'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        </td>

                        <td className="py-3 px-4 max-w-xs text-xs text-slate-600 leading-snug">
                          {task.recommendedAction}
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => {
                                setSelectedTask(task);
                                setNotesModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition"
                              title="Internal Notes & Audit Log"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-slate-600" />
                              <span>{task.notes?.length || 0}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="p-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/50">
            <span className="text-xs text-slate-500">
              Page {page} of {totalPages || 1} ({totalTasks} total tasks)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Reassignment Modal */}
        {reassignModalOpen && selectedTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">Reassign Follow-up Task</h3>
                <button
                  onClick={() => setReassignModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 text-xs text-slate-600 space-y-1">
                <p>
                  <span className="font-semibold text-slate-800">Order ID: </span>
                  {selectedTask.orderId}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Current Assignee: </span>
                  {selectedTask.assignedToName}
                </p>
                <p>
                  <span className="font-semibold text-slate-800">Exception: </span>
                  {selectedTask.exceptionType}
                </p>
              </div>

              <form onSubmit={handleReassignSubmit} className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select New Assignee
                  </label>
                  <select
                    required
                    value={targetEmployeeId}
                    onChange={(e) => setTargetEmployeeId(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department || emp.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReassignModalOpen(false)}
                    className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isReassigning || !targetEmployeeId}
                    className="flex-1 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50"
                  >
                    {isReassigning ? 'Reassigning...' : 'Confirm Reassign'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Internal Notes & History Modal */}
        {notesModalOpen && selectedTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Task Notes & Timeline — {selectedTask.orderId}
                  </h3>
                  <p className="text-[11px] text-slate-500">{selectedTask.reason}</p>
                </div>
                <button
                  onClick={() => setNotesModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Notes List */}
              <div className="flex-1 overflow-y-auto py-4 space-y-3">
                {selectedTask.notes?.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">
                    No notes recorded yet for this task.
                  </p>
                ) : (
                  selectedTask.notes?.map((note, idx) => (
                    <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                      <div className="flex items-center justify-between mb-1 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-800">{note.authorName}</span>
                        <span>{formatDateSafe(note.createdAt, 'dd MMM, HH:mm')}</span>
                      </div>
                      <p className="text-slate-700">{note.message}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Add Note Form */}
              <form onSubmit={handleAddNote} className="pt-3 border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Add an internal follow-up note..."
                  value={newNoteMessage}
                  onChange={(e) => setNewNoteMessage(e.target.value)}
                  className="flex-1 text-xs px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                />
                <button
                  type="submit"
                  disabled={isAddingNote || !newNoteMessage.trim()}
                  className="px-3.5 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
