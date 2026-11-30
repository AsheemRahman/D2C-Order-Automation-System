'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import { RuleConfig } from '../../types';
import { useAuth } from '../../lib/auth-context';
import { Save, RefreshCw, CheckCircle2, } from 'lucide-react';
import { toast } from 'sonner';

export default function SettingsPage() {
  const { isManager } = useAuth();
  const [config, setConfig] = useState<RuleConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form Fields
  const [dispatchDelayThresholdHours, setDispatchDelayThresholdHours] = useState(24);
  const [unconfirmedHoursThreshold, setUnconfirmedHoursThreshold] = useState(2);
  const [highValueThreshold, setHighValueThreshold] = useState(5000);
  const [unconfirmedDeadlineHours, setUnconfirmedDeadlineHours] = useState(2);
  const [dispatchDelayDeadlineHours, setDispatchDelayDeadlineHours] = useState(4);
  const [shipmentDelayDeadlineHours, setShipmentDelayDeadlineHours] = useState(8);
  const [failedDeliveryDeadlineHours, setFailedDeliveryDeadlineHours] = useState(4);

  // Re-evaluation outcome
  const [lastReevaluation, setLastReevaluation] = useState<{
    totalOrders: number;
    newExceptions: number;
  } | null>(null);

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/config');
      const data: RuleConfig = res.data.data;
      setConfig(data);
      setDispatchDelayThresholdHours(data.dispatchDelayHoursThreshold);
      setUnconfirmedHoursThreshold(data.unconfirmedHoursThreshold);
      setHighValueThreshold(data.highValueThreshold);
      setUnconfirmedDeadlineHours(data.unconfirmedDeadlineHours);
      setDispatchDelayDeadlineHours(data.dispatchDelayDeadlineHours);
      setShipmentDelayDeadlineHours(data.shipmentDelayDeadlineHours);
      setFailedDeliveryDeadlineHours(data.failedDeliveryDeadlineHours);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to fetch rule configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) {
      toast.error('Only Managers or Admins can modify rule configurations.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.patch('/config', {
        dispatchDelayHoursThreshold: Number(dispatchDelayThresholdHours),
        unconfirmedHoursThreshold: Number(unconfirmedHoursThreshold),
        highValueThreshold: Number(highValueThreshold),
        unconfirmedDeadlineHours: Number(unconfirmedDeadlineHours),
        dispatchDelayDeadlineHours: Number(dispatchDelayDeadlineHours),
        shipmentDelayDeadlineHours: Number(shipmentDelayDeadlineHours),
        failedDeliveryDeadlineHours: Number(failedDeliveryDeadlineHours),
      });

      toast.success(res.data.message || 'Rules updated & re-evaluated!');
      setConfig(res.data.data.config);
      setLastReevaluation({
        totalOrders: res.data.data.reevaluation.totalOrdersEvaluated,
        newExceptions: res.data.data.reevaluation.newExceptionsCount,
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update rule configuration');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Business Rules & SLA Engine Configuration
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Dynamically adjust operational SLA thresholds; updates trigger real-time re-evaluation of all orders
            </p>
          </div>
          <button
            onClick={fetchConfig}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reset to Current</span>
          </button>
        </div>

        {/* Re-evaluation banner */}
        {lastReevaluation && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3 text-xs text-emerald-800">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold">Automated Re-evaluation Complete: </span>
              <span>
                Scanned {lastReevaluation.totalOrders} total orders in database and generated{' '}
                <strong className="font-bold text-emerald-900">
                  {lastReevaluation.newExceptions} new exception tasks
                </strong>{' '}
                under the updated SLA thresholds!
              </span>
            </div>
          </div>
        )}

        {/* Configuration Form */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">Core SLA Violation Thresholds</h3>
              <p className="text-xs text-slate-500 mb-4">
                Define the time elapsed before an order is automatically flagged as an SLA exception.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/80">
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Rule 1: Unconfirmed Order Threshold (Hours)
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Orders remaining unconfirmed for longer than this time are flagged.
                  </p>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      required
                      value={unconfirmedHoursThreshold}
                      onChange={(e) => setUnconfirmedHoursThreshold(Number(e.target.value))}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-bold focus:outline-emerald-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      hours
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/80">
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Rule 2: Dispatch Delay Threshold (Hours)
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Confirmed orders not dispatched within this time are flagged.
                  </p>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      required
                      value={dispatchDelayThresholdHours}
                      onChange={(e) => setDispatchDelayThresholdHours(Number(e.target.value))}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-bold focus:outline-emerald-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      hours
                    </span>
                  </div>
                </div>

                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Rule 5: High-Value Order Threshold (₹)
                  </label>
                  <p className="text-[11px] text-slate-500 mb-2">
                    Orders exceeding this monetary value that remain undelivered past expected delivery date trigger VIP priority handling.
                  </p>
                  <div className="relative">
                    <input
                      type="number"
                      step="100"
                      min="500"
                      required
                      value={highValueThreshold}
                      onChange={(e) => setHighValueThreshold(Number(e.target.value))}
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 font-bold focus:outline-emerald-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      INR (₹)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 mb-1">
                Resolution Deadlines for Generated Tasks
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Assigned staff resolution SLA windows added to the task creation timestamp.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Unconfirmed Deadline
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={unconfirmedDeadlineHours}
                    onChange={(e) => setUnconfirmedDeadlineHours(Number(e.target.value))}
                    className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">hours from flag</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Dispatch Delay Deadline
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={dispatchDelayDeadlineHours}
                    onChange={(e) => setDispatchDelayDeadlineHours(Number(e.target.value))}
                    className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">hours from flag</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Shipment Delay Deadline
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={shipmentDelayDeadlineHours}
                    onChange={(e) => setShipmentDelayDeadlineHours(Number(e.target.value))}
                    className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">hours from flag</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Failed Delivery (NDR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={failedDeliveryDeadlineHours}
                    onChange={(e) => setFailedDeliveryDeadlineHours(Number(e.target.value))}
                    className="w-full text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">hours (Immediate)</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Changes will be immutably recorded in the system audit trail.
              </span>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition shadow-2xs shadow-emerald-600/30"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Re-evaluating Orders...' : 'Apply & Re-evaluate Orders'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
