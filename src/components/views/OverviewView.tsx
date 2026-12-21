import React, { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { forecastRevenue } from '../../utils/forecast';
import type { SalesRecord, KPISummary } from '../../types';
import type { User } from '@supabase/supabase-js';
import { calculateKPISummary, getMonthlyTimeline, getCategoryBreakdown, getRegionalBreakdown, getSalesRepLeaderboard, formatCurrency, formatPercent } from '../../utils/dataAnalytics';

interface OverviewViewProps {
  records: SalesRecord[];
  summary: KPISummary;
  currentUser?: User | null;
  onDrilldown: (field: 'regions' | 'categories', value: string) => void;
  onResetScope: () => void;
  onOpenAiInsights?: () => void;
  onRequireAuth?: (reason: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({records, summary: kpi, currentUser, onOpenAiInsights, onRequireAuth, onDrilldown, onResetScope}) => {
  const [revenueChange, setRevenueChange] = useState(0);
  const [costChange, setCostChange] = useState(0);
  const [metric, setMetric] = useState<'sales' | 'profit'>('sales');
  // The executive view, exports, AI analysis and other tabs share the same dataset scope.
  const scoped = records;
  const projectedRevenue = kpi.totalSales * (1 + revenueChange / 100);
  const projectedCosts = kpi.cogs * (1 + costChange / 100);
  const projectedProfit = projectedRevenue - projectedCosts - kpi.operatingExpenses;
  const timeline = useMemo(() => getMonthlyTimeline(scoped), [scoped]);
  const forecast = useMemo(() => forecastRevenue(timeline), [timeline]);
  const regional = useMemo(() => getRegionalBreakdown(scoped), [scoped]);
  const categoryData = useMemo(() => getCategoryBreakdown(scoped), [scoped]);
  const reps = useMemo(() => getSalesRepLeaderboard(scoped).slice(0,5), [scoped]);
  const panel = 'rounded-lg border border-[#dce3dc] bg-white p-5';
  const control = 'rounded-md border border-[#ccd7ce] bg-white px-3 py-2 text-sm text-[#20382d] focus-visible:outline-2 focus-visible:outline-[#226a52]';
  return <section className="rounded-xl bg-[#f7f8f5] p-4 text-[#202b28] sm:p-7 space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-[#226a52]">SalesMatrix / Decision workspace</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight">Executive overview</h2>
      <p className="mt-1 text-sm text-[#52635a]">{scoped.length.toLocaleString()} line items in the selected scope</p></div>
      {onOpenAiInsights && <button className="rounded-md bg-[#226a52] px-4 py-3 text-sm font-semibold text-white flex items-center gap-2" onClick={() => {if (!currentUser) onRequireAuth?.('Sign in to access AI analysis'); else onOpenAiInsights();}}>Ask analyst <ArrowUpRight size={16}/></button>}
    </header>
    <div className="flex flex-wrap gap-3 items-center justify-between border-y border-[#dce3dc] py-3">
      <p className="text-sm text-[#52635a]">All charts, reports and analyst questions use the dashboard filters above.</p>
      <button className={control+' flex items-center gap-2'} onClick={onResetScope}><RotateCcw size={14}/> Clear filters</button>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[['Revenue',formatCurrency(kpi.totalSales),'Matching-month YoY: '+formatPercent(kpi.salesGrowthYoY ?? NaN)],['Gross profit',formatCurrency(kpi.grossProfit),formatPercent(kpi.grossMargin)+' gross margin'],['Net profit',formatCurrency(kpi.netProfit),formatPercent(kpi.netMargin)+' net margin'],['Orders',kpi.totalOrders.toLocaleString(),'AOV '+formatCurrency(kpi.avgOrderValue)]].map(([label,value,note])=><div key={label} className={panel}><p className="text-sm text-[#52635a]">{label}</p><p className="my-2 text-2xl font-semibold tabular-nums">{value}</p><p className="text-xs text-[#52635a]">{note}</p></div>)}
    </div>
    {!scoped.length ? <div className={panel} role="status">No records match these filters. Reset the overview to explore other data.</div> : <>
    <div className="grid lg:grid-cols-3 gap-4">
      <div className={panel+' lg:col-span-2 min-w-0'}>
        <div className="flex flex-wrap justify-between gap-3 mb-5"><div><h3 className="font-semibold text-lg">Monthly performance</h3><p className="text-xs text-[#52635a]">Observed reporting months</p></div><div className="flex gap-1">{(['sales','profit'] as const).map(m=><button key={m} aria-pressed={metric===m} onClick={()=>setMetric(m)} className={control+(metric===m?' !bg-[#e2eee5]':'')}>{m==='sales'?'Revenue':'Gross profit'}</button>)}</div></div>
        <div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={timeline}><CartesianGrid vertical={false} stroke="#e4e8e3"/><XAxis dataKey="dateKey" tick={{fontSize:11,fill:'#52635a'}}/><YAxis tickFormatter={formatCurrency} tick={{fontSize:11,fill:'#52635a'}} width={75}/><Tooltip formatter={v=>formatCurrency(Number(v))}/><Line type="monotone" dataKey={metric} name={metric==='sales'?'Revenue':'Gross profit'} stroke="#226a52" strokeWidth={2.5} dot={false}/></LineChart></ResponsiveContainer></div>
      </div>
      <div className={panel}><h3 className="font-semibold text-lg">Profit bridge</h3><p className="text-xs text-[#52635a] mb-4">From revenue to net earnings</p>{[['Revenue',kpi.totalSales],['Less: direct costs',-kpi.cogs],['Gross profit',kpi.grossProfit],['Less: operating costs',-kpi.operatingExpenses],['Net profit',kpi.netProfit]].map(([label,value])=><div key={label} className="flex justify-between gap-2 border-b border-[#e4e8e3] py-3 text-sm"><span>{label}</span><strong className="tabular-nums">{formatCurrency(Number(value))}</strong></div>)}<p className="mt-4 text-xs text-[#52635a]">Operating expenses may include dataset estimates.</p></div>
    </div>
    <div className="grid md:grid-cols-2 gap-4">{[{title:'Regional revenue',items:regional.map(r=>({name:r.region,sales:r.sales})),select:(name:string)=>onDrilldown('regions',name)},{title:'Category revenue',items:categoryData.map(c=>({name:c.category,sales:c.sales})),select:(name:string)=>onDrilldown('categories',name)}].map(group=><div className={panel} key={group.title}><h3 className="font-semibold text-lg">{group.title}</h3><p className="text-xs text-[#52635a] mb-3">Select a row to filter the entire workspace</p>{group.items.map(item=><button key={item.name} onClick={()=>group.select(item.name)} className="w-full text-left py-2 hover:bg-[#f0f5ef] focus-visible:outline-2"><span className="flex justify-between gap-2 text-sm"><span>{item.name}</span><strong>{formatCurrency(item.sales)}</strong></span><span className="block h-1.5 bg-[#e4e8e3] mt-2 rounded"><span className="block h-full rounded bg-[#226a52]" style={{width: Math.max(0,Math.min(100,kpi.totalSales>0?item.sales/kpi.totalSales*100:0))+'%'}}/></span></button>)}</div>)}</div>
    <div className={panel}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-semibold text-lg">Next-month revenue baseline</h3><p className="text-sm text-[#52635a]">Three-month moving average with walk-forward validation.</p></div>
        {forecast && <span className="rounded-md bg-[#e2eee5] px-3 py-2 text-sm font-medium">{forecast.month}</span>}
      </div>
      {forecast ? <div className="grid gap-4 sm:grid-cols-3 mt-4">
        <div><p className="text-xs text-[#52635a]">Baseline revenue</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(forecast.expected)}</p></div>
        <div><p className="text-xs text-[#52635a]">Mean absolute backtest error</p><p className="text-2xl font-semibold tabular-nums">{formatCurrency(forecast.meanAbsoluteError)}</p></div>
        <div><p className="text-xs text-[#52635a]">Validation months</p><p className="text-2xl font-semibold tabular-nums">{forecast.backtestCount}</p></div>
      </div> : <p className="mt-4 text-sm" role="status">At least six consecutive observed months are needed. Missing months are not assumed to be zero.</p>}
      <p className="mt-4 text-xs text-[#52635a]">Illustrative baseline from the selected records, not a guarantee or seasonal model. Incomplete reporting months can distort the estimate.</p>
    </div>
    <div className={panel}>
      <h3 className="font-semibold text-lg">What-if scenario</h3>
      <p className="text-sm text-[#52635a] mb-4">Illustrative sensitivity analysis, not a forecast. Operating expenses stay fixed; revenue and direct costs vary independently.</p>
      <div className="grid md:grid-cols-2 gap-4">
        <label className="grid gap-2 text-sm">Revenue change: {revenueChange}%<input type="range" min={-50} max={50} step={1} value={revenueChange} onChange={e=>setRevenueChange(Number(e.target.value))}/></label>
        <label className="grid gap-2 text-sm">Direct cost change: {costChange}%<input type="range" min={-50} max={50} step={1} value={costChange} onChange={e=>setCostChange(Number(e.target.value))}/></label>
      </div>
      <div className="grid sm:grid-cols-3 gap-3 mt-4" aria-live="polite">{[['Scenario revenue',projectedRevenue],['Scenario net profit',projectedProfit],['Net profit change',projectedProfit-kpi.netProfit]].map(([label,value])=><div key={label} className="border-t border-[#dce3dc] pt-3"><p className="text-sm">{label}</p><strong className="text-xl tabular-nums">{formatCurrency(Number(value))}</strong></div>)}</div>
      <button className={control+' mt-4'} onClick={()=>{setRevenueChange(0);setCostChange(0);}}>Reset scenario</button>
    </div>
    <div className={panel}><h3 className="font-semibold text-lg mb-3">Account executive performance</h3><div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead className="text-[#52635a]"><tr><th className="py-2">Executive</th><th>Revenue</th><th>Gross margin</th></tr></thead><tbody>{reps.map(rep=><tr key={rep.name} className="border-t border-[#e4e8e3]"><td className="py-3">{rep.name}</td><td>{formatCurrency(rep.sales)}</td><td>{formatPercent(rep.margin)}</td></tr>)}</tbody></table></div></div>
    </>}
  </section>;
};
