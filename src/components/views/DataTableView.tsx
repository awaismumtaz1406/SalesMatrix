import React, { useState } from 'react';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Copy, 
  Check, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  FileSpreadsheet 
} from 'lucide-react';
import { SalesRecord } from '../../types';
import { formatCurrency, formatPercent, generateSalesCsv } from '../../utils/dataAnalytics';

interface DataTableViewProps {
  records: SalesRecord[];
}

export const DataTableView: React.FC<DataTableViewProps> = ({ records }) => {
  const [sortCol, setSortCol] = useState<keyof SalesRecord>('orderDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [tableSearch, setTableSearch] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSort = (col: keyof SalesRecord) => {
    if (sortCol === col) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
  };

  // Local table search
  const filtered = records.filter(r => {
    if (!tableSearch.trim()) return true;
    const q = tableSearch.toLowerCase();
    return (
      r.orderId.toLowerCase().includes(q) ||
      r.customerName.toLowerCase().includes(q) ||
      r.productName.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.salesRep.toLowerCase().includes(q) ||
      r.region.toLowerCase().includes(q) ||
      r.country.toLowerCase().includes(q)
    );
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    const aVal = a[sortCol];
    const bVal = b[sortCol];
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    }
    return sortDir === 'asc'
      ? String(aVal).localeCompare(String(bVal))
      : String(bVal).localeCompare(String(aVal));
  });

  // Pagination
  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const currentPage = Math.min(page, totalPages);
  const paginated = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const copyRow = (r: SalesRecord) => {
    navigator.clipboard.writeText(JSON.stringify(r, null, 2));
    setCopiedId(r.orderId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportCsv = () => {
    const encodedUri = URL.createObjectURL(new Blob([generateSalesCsv(filtered)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `sales_data_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(encodedUri), 1000);
  };

  const renderSortIcon = (col: keyof SalesRecord) => {
    if (sortCol !== col) return <ArrowUpDown className="w-3 h-3 text-slate-500 opacity-60 inline ml-1" />;
    return sortDir === 'asc' 
      ? <ArrowUp className="w-3 h-3 text-indigo-700 inline ml-1" />
      : <ArrowDown className="w-3 h-3 text-indigo-700 inline ml-1" />;
  };

  return (
    <div className="space-y-4">
      
      {/* Table Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Filter table rows"
            placeholder="Filter table rows..."
            value={tableSearch}
            onChange={e => {
              setTableSearch(e.target.value);
              setPage(1);
            }}
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="text-xs text-slate-600">
            Showing <strong className="text-slate-800">{filtered.length}</strong> records
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={e => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-800 focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-100 text-slate-800 border border-slate-300 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-slate-600 font-semibold uppercase tracking-wider">
                <th scope="col" aria-sort={sortCol === 'orderId' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('orderId')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Order ID {renderSortIcon('orderId')}</button></th>
                <th scope="col" aria-sort={sortCol === 'orderDate' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('orderDate')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Date {renderSortIcon('orderDate')}</button></th>
                <th scope="col" aria-sort={sortCol === 'customerName' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('customerName')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Customer {renderSortIcon('customerName')}</button></th>
                <th scope="col" aria-sort={sortCol === 'productName' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('productName')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Product {renderSortIcon('productName')}</button></th>
                <th scope="col" aria-sort={sortCol === 'category' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('category')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Category {renderSortIcon('category')}</button></th>
                <th scope="col" aria-sort={sortCol === 'region' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('region')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Region {renderSortIcon('region')}</button></th>
                <th scope="col" aria-sort={sortCol === 'salesRep' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 whitespace-nowrap"><button type="button" onClick={() => handleSort('salesRep')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Sales Rep {renderSortIcon('salesRep')}</button></th>
                <th scope="col" aria-sort={sortCol === 'quantity' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('quantity')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Qty {renderSortIcon('quantity')}</button></th>
                <th scope="col" aria-sort={sortCol === 'discount' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('discount')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Disc % {renderSortIcon('discount')}</button></th>
                <th scope="col" aria-sort={sortCol === 'sales' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('sales')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Total Sales {renderSortIcon('sales')}</button></th>
                <th scope="col" aria-sort={sortCol === 'cost' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('cost')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">COGS {renderSortIcon('cost')}</button></th>
                <th scope="col" aria-sort={sortCol === 'grossProfit' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('grossProfit')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Gross Profit {renderSortIcon('grossProfit')}</button></th>
                <th scope="col" aria-sort={sortCol === 'operatingExpenses' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('operatingExpenses')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">OPEX {renderSortIcon('operatingExpenses')}</button></th>
                <th scope="col" aria-sort={sortCol === 'netProfit' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('netProfit')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Net Profit {renderSortIcon('netProfit')}</button></th>
                <th scope="col" aria-sort={sortCol === 'profitMargin' ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'} className="py-3 px-3 hover:text-slate-900 text-right whitespace-nowrap"><button type="button" onClick={() => handleSort('profitMargin')} className="rounded focus-visible:ring-2 focus-visible:ring-indigo-600">Margin % {renderSortIcon('profitMargin')}</button></th>
                <th className="py-3 px-3 text-center whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {paginated.map((r) => (
                <tr key={r.orderId} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 font-mono font-medium text-slate-700 whitespace-nowrap">
                    {r.orderId}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {r.orderDate}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap max-w-[160px] truncate" title={r.customerName}>
                    {r.customerName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap max-w-[180px] truncate" title={r.productName}>
                    {r.productName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {r.category}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                    {r.region}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                    {r.salesRep}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {r.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-amber-700">
                    {Math.round(r.discount * 100)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatCurrency(r.sales)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-amber-700 whitespace-nowrap">
                    {formatCurrency(r.cogs ?? r.cost)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                    {formatCurrency(r.grossProfit ?? (r.sales - r.cost))}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-purple-700 whitespace-nowrap">
                    {formatCurrency(r.operatingExpenses ?? 0)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-teal-800 whitespace-nowrap">
                    {formatCurrency(r.netProfit ?? r.profit)}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                      {formatPercent(r.profitMargin)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                    <button
                      onClick={() => copyRow(r)}
                      className="p-1 rounded hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
                      title="Copy Row JSON"
                    >
                      {copiedId === r.orderId ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-600">
            Page <strong className="text-slate-900">{currentPage}</strong> of <strong className="text-slate-900">{totalPages}</strong>
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              aria-label="Previous page"
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-slate-900 disabled:opacity-40 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

    </div>
  );
};
