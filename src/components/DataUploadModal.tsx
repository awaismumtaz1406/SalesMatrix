import React, { useState, useRef } from 'react';
import { 
  X, 
  Upload, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertCircle, 
  Download, 
  RotateCcw, 
  Table, 
  FileText 
} from 'lucide-react';
import { SalesRecord, ColumnMetadata } from '../types';
import { parseCsvToRecords, extractColumnMetadata, inspectCsvMapping, csvMappingFields, type CsvMapping, formatCurrency } from '../utils/dataAnalytics';
import { DEFAULT_SALES_CSV_STRING } from '../data/defaultSalesData';

interface DataUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadNewData: (records: SalesRecord[], datasetName: string) => void;
  onResetToDefault: () => void;
  currentDatasetName: string;
  currentRecords: SalesRecord[];
}

export const DataUploadModal: React.FC<DataUploadModalProps> = ({
  isOpen,
  onClose,
  onLoadNewData,
  onResetToDefault,
  currentDatasetName,
  currentRecords
}) => {
  const [activeTab, setActiveTab] = useState<'upload' | 'paste' | 'schema'>('upload');
  const [pastedText, setPastedText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<SalesRecord[] | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [rawCsv, setRawCsv] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<CsvMapping>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const close = () => { setRawCsv(''); setHeaders([]); setPreviewData(null); setErrorMsg(null); onClose(); };
  if (!isOpen) return null;

  const metadata = extractColumnMetadata(currentRecords);

  const validate = (content:string, selected:CsvMapping) => {
    const {records,errors} = parseCsvToRecords(content, selected);
    setErrorMsg(errors.length ? errors.slice(0,4).join(' · ') + (errors.length>4 ? ` · ${errors.length-4} more errors` : '') : null);
    setPreviewData(records.length && !errors.length ? records : null);
  };
  const prepare = (content:string,name:string) => {
    setPreviewData(null);
    setErrorMsg(null);
    if (!content.trim() || content.length > 10 * 1024 * 1024) {
      setRawCsv(''); setHeaders([]); setErrorMsg('Choose a nonempty CSV smaller than 10 MB.'); return;
    }
    const detected = inspectCsvMapping(content);
    setRawCsv(content);
    setHeaders(detected.headers);
    setMapping(detected.mapping);
    setPreviewFileName(name);
    validate(content, detected.mapping);
  };
  const handleFileUpload = (file: File) => {
    setPreviewData(null);
    setRawCsv(''); setHeaders([]); setErrorMsg(null);
    if (file.size > 10 * 1024 * 1024) { setErrorMsg('CSV exceeds 10 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => prepare(String(reader.result ?? ''), file.name);
    reader.onerror = () => setErrorMsg('Unable to read this CSV. Please try again.');
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handlePasteParse = () => prepare(pastedText, 'Pasted_Sales_Data.csv');

  const applyPreviewData = () => {
    if (previewData && previewData.length > 0) {
      onLoadNewData(previewData, previewFileName || 'Custom Sales Data.csv');
      close();
    }
  };

  const handleDownloadTemplate = () => {
    const csvContent = 'data:text/csv;charset=utf-8,' + DEFAULT_SALES_CSV_STRING;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'Sales data - Sheet1.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="CSV import" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Data Management & CSV Import</h3>
              <p className="text-xs text-slate-400">Current dataset: <strong className="text-emerald-400">{currentDatasetName}</strong> ({currentRecords.length} records)</p>
            </div>
          </div>
          <button
            onClick={close}
            aria-label="Close CSV import"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-5 pt-2">
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'upload'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            File Upload
          </button>
          <button
            onClick={() => setActiveTab('paste')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'paste'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Paste CSV Text
          </button>
          <button
            onClick={() => setActiveTab('schema')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all flex items-center gap-1.5 ${
              activeTab === 'schema'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Table className="w-3.5 h-3.5" />
            Schema & Columns
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-rose-950/50 border border-rose-800/60 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-4">
              {/* Dropzone */}
              <div role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileInputRef.current?.click();}}}
                onDragOver={e => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-indigo-500/80 rounded-2xl p-8 text-center cursor-pointer bg-slate-950/40 hover:bg-slate-950/70 transition-all group"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={e => {
                    if (e.target.files && e.target.files.length > 0) {
                      handleFileUpload(e.target.files[0]);
                    }
                  }}
                />
                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-semibold text-white">
                  Drop your CSV file here, or browse
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Accepts standard comma-separated files like <code className="text-indigo-300">Sales data - Sheet1.csv</code> with automatic header mapping.
                </p>
              </div>

              {/* Quick Template & Restore Buttons */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={onResetToDefault}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-indigo-400" />
                  Restore default Sales data - Sheet1.csv
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Download Sales data - Sheet1.csv
                </button>
              </div>
            </div>
          )}

          {activeTab === 'paste' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Paste raw CSV text (including headers):
                </label>
                <textarea
                  rows={8}
                  value={pastedText}
                  onChange={e => setPastedText(e.target.value)}
                  placeholder="Order ID,Order Date,Customer Name,Region,Category,Sales,Profit..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="button"
                onClick={handlePasteParse}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow-md transition-colors"
              >
                Parse & Preview CSV
              </button>
            </div>
          )}

          {activeTab === 'schema' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Detected schema for the active dataset ({metadata.length} columns detected):
              </p>
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {metadata.map(col => (
                  <div key={col.key} className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-white">{col.label}</span>
                      <span className="ml-2 font-mono text-[10px] text-slate-500">({col.key})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                        {col.type}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {col.uniqueValuesCount} unique
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {rawCsv && headers.length > 0 && <div className="rounded-xl border border-slate-700 p-3 space-y-3">
            <h4 className="font-semibold text-sm text-white">Map columns</h4>
            <p className="text-xs text-slate-300">Confirm the automatically detected columns. Dates must use YYYY-MM-DD. Map total direct costs (not unit cost). Missing cost and operating expense values use 55% and 16% revenue estimates respectively.</p>
            <div className="grid sm:grid-cols-2 gap-3">
              {(Object.keys(csvMappingFields) as Array<keyof typeof csvMappingFields>).map(field=><label key={field} className="grid gap-1 text-xs text-slate-300">
                {{orderDate:'Order date',sales:'Revenue',quantity:'Quantity',unitPrice:'Unit price',cost:'Direct costs',operatingExpenses:'Operating expenses'}[field]}
                <select className="bg-slate-950 text-white border border-slate-700 p-2 rounded-md" value={mapping[field]??''} onChange={e=>{setMapping(previous=>({...previous,[field]:e.target.value}));setPreviewData(null);}}>
                  <option value="">Not mapped</option>{headers.map((header,i)=><option key={i} value={header}>{header}</option>)}
                </select>
              </label>)}
            </div>
            <button type="button" className="rounded-lg bg-indigo-600 text-white px-3 py-2 text-xs font-semibold" onClick={()=>validate(rawCsv,mapping)}>Validate and preview</button>
          </div>}
          {/* Preview Section */}
          {previewData && (
            <div className="mt-4 p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Successfully parsed {previewData.length} records!
                </div>
                <span className="text-xs text-indigo-300">{previewFileName}</span>
              </div>
              <p className="text-xs text-slate-300">
                Review the first five rows before replacing the current dashboard.
              </p>
              <div className="overflow-x-auto"><table className="w-full text-xs text-left text-slate-200"><thead><tr><th>Date</th><th>Order</th><th>Revenue</th><th>Cost</th></tr></thead><tbody>{previewData.slice(0,5).map((r,i)=><tr key={i} className="border-t border-slate-700"><td className="py-2">{r.orderDate}</td><td>{r.orderId}</td><td>{formatCurrency(r.sales)}</td><td>{formatCurrency(r.cogs)}</td></tr>)}</tbody></table></div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewData(null)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applyPreviewData}
                  className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 transition-all"
                >
                  Load into Dashboard
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400">
          <span>RFC-4180 Compliant CSV parser</span>
          <button
            onClick={close}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
