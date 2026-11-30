'use client';

import React, { useState, useEffect } from 'react';
import { AppLayout } from '../../components/layout/AppLayout';
import { api } from '../../lib/api';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Download,
  History,
  ArrowRight,
  FileText,
  RefreshCw,
  X,
} from 'lucide-react';
import { formatDateSafe } from '../../lib/utils';
import { toast } from 'sonner';

interface IngestionPreview {
  fileName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  validRows: any[];
  invalidRows: any[];
}

interface ImportBatchRecord {
  _id: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  uploadedByName: string;
  createdAt: string;
}

export default function ImportsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<IngestionPreview | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);
  const [batches, setBatches] = useState<ImportBatchRecord[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(true);

  // Drag and drop states
  const [isDragging, setIsDragging] = useState(false);

  const fetchBatches = async () => {
    try {
      setLoadingBatches(true);
      const res = await api.get('/imports/batches');
      setBatches(res.data.data);
    } catch (err: any) {
      console.error('Failed to load import batches', err);
    } finally {
      setLoadingBatches(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.name.match(/\.(xlsx|xls|csv)$/i)) {
      toast.error('Invalid file format. Please upload an Excel (.xlsx, .xls) or CSV file.');
      return;
    }
    setFile(selectedFile);
    setPreview(null);
  };

  const handleUploadAndPreview = async () => {
    if (!file) {
      toast.error('Please select an Excel or CSV file first.');
      return;
    }

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/imports/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setPreview(res.data.data);
      toast.success(
        `Parsed ${res.data.data.totalRows} rows: ${res.data.data.validCount} valid, ${res.data.data.invalidCount} invalid.`
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to parse file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.validCount === 0) {
      toast.error('No valid rows available to import.');
      return;
    }

    setIsCommitting(true);
    try {
      const res = await api.post('/imports/confirm', {
        previewData: preview,
      });

      toast.success(res.data.message || 'Import successful!');
      setPreview(null);
      setFile(null);
      fetchBatches();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Import failed.');
    } finally {
      setIsCommitting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await api.get('/imports/sample-template', {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'orders_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Template downloaded.');
    } catch (err: any) {
      toast.error('Failed to download template.');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Excel / CSV Order Ingestion
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Upload customer order spreadsheets with automated pre-validation and SLA exception rules
            </p>
          </div>
          <button
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs transition"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Download Sample Template</span>
          </button>
        </div>

        {/* Upload Drop Zone */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                handleFileSelect(e.dataTransfer.files[0]);
              }
            }}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition flex flex-col items-center justify-center ${
              isDragging
                ? 'border-emerald-500 bg-emerald-50/50'
                : 'border-slate-300 hover:border-emerald-400 bg-slate-50/50'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">
              Drag and drop your spreadsheet here, or{' '}
              <label className="text-emerald-600 hover:underline cursor-pointer">
                browse files
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileSelect(e.target.files[0]);
                    }
                  }}
                />
              </label>
            </h3>
            <p className="text-xs text-slate-400 mt-1">Supports Excel (.xlsx, .xls) and CSV (.csv) up to 10MB</p>

            {file && (
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 shadow-2xs">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>{file.name}</span>
                <span className="text-slate-400 text-[10px]">
                  ({(file.size / 1024).toFixed(1)} KB)
                </span>
                <button
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                  }}
                  className="text-slate-400 hover:text-rose-500 p-0.5 ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Validated fields: Order ID, Order date, Customer name, Phone, Value, Payment, Status, EDD
            </span>
            <button
              disabled={!file || isUploading}
              onClick={handleUploadAndPreview}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition shadow-2xs shadow-emerald-600/30"
            >
              {isUploading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Parsing Spreadsheet...</span>
                </>
              ) : (
                <>
                  <span>Inspect & Preview Data</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Ingestion Preview & Validation Report */}
        {preview && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Pre-Import Validation Summary — {preview.fileName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review valid rows and validation errors before committing to the database
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{preview.validCount} Valid</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>{preview.invalidCount} Invalid</span>
                  </span>
                </div>

                <button
                  disabled={preview.validCount === 0 || isCommitting}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition shadow-2xs shadow-emerald-600/30"
                >
                  {isCommitting ? (
                    'Importing to Database...'
                  ) : (
                    <>
                      <span>Confirm & Import ({preview.validCount} Orders)</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Validation Errors Table (If any) */}
            {preview.invalidCount > 0 && (
              <div className="p-5 border-b border-slate-200 bg-rose-50/20">
                <h4 className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Validation Failures (These rows will be skipped):</span>
                </h4>
                <div className="max-h-52 overflow-y-auto rounded-lg border border-rose-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-rose-50 text-rose-900 font-semibold border-b border-rose-100">
                      <tr>
                        <th className="py-2 px-3">Row #</th>
                        <th className="py-2 px-3">Order ID</th>
                        <th className="py-2 px-3">Validation Errors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rose-100 text-slate-700">
                      {preview.invalidRows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-rose-50/30">
                          <td className="py-2 px-3 font-mono font-semibold text-slate-500">
                            {row.rowNumber}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {row.orderId || '<MISSING>'}
                          </td>
                          <td className="py-2 px-3 text-rose-600 font-medium">
                            {row.errors.join(' • ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Valid Rows Preview */}
            <div className="p-5">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Sample Valid Records ({Math.min(5, preview.validCount)} of {preview.validCount} shown):
              </h4>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Order ID</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Value</th>
                      <th className="py-2.5 px-3">Payment</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Assigned Employee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {preview.validRows.slice(0, 5).map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-semibold text-emerald-700">{row.orderId}</td>
                        <td className="py-2.5 px-3 font-medium">{row.customerName}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                          {row.phoneNumber}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">₹{row.orderValue}</td>
                        <td className="py-2.5 px-3 uppercase text-[10px] font-bold">
                          {row.paymentType}
                        </td>
                        <td className="py-2.5 px-3 uppercase text-[10px] font-bold">
                          {row.orderStatus}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {row.assignedEmployeeName || 'Auto-assign least loaded'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Import Batches History */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">Import Batch History</h3>
            </div>
            <button
              onClick={fetchBatches}
              className="text-slate-400 hover:text-slate-600 p-1 rounded"
              title="Refresh History"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBatches ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/75 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Uploaded File</th>
                  <th className="py-3 px-4">Upload Timestamp</th>
                  <th className="py-3 px-4">Total Rows</th>
                  <th className="py-3 px-4">Valid Imported</th>
                  <th className="py-3 px-4">Invalid Skipped</th>
                  <th className="py-3 px-4">Uploaded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {batches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No import batch history yet. Upload an Excel or CSV file above to get started.
                    </td>
                  </tr>
                ) : (
                  batches.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-semibold text-slate-900 flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        <span>{b.fileName}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {formatDateSafe(b.createdAt, 'dd MMM yyyy, HH:mm')}
                      </td>
                      <td className="py-3 px-4 font-semibold">{b.totalRows}</td>
                      <td className="py-3 px-4 text-emerald-600 font-semibold">{b.validRows}</td>
                      <td className="py-3 px-4 text-rose-600 font-semibold">{b.invalidRows}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{b.uploadedByName}</td>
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
