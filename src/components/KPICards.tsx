import React from 'react';
import { KPISummary } from '../types';
import { formatCurrency, formatPercent } from '../utils/dataAnalytics';

export const KPICards: React.FC<{summary: KPISummary}> = ({summary}) => (
  <section className="mb-5">
    <div className="flex flex-wrap justify-between items-end gap-2 mb-3">
      <h2 className="font-semibold text-xl text-[#202b28]">Financial performance</h2>
      <p className="text-xs text-slate-600">{summary.totalOrders.toLocaleString()} orders · AOV {formatCurrency(summary.avgOrderValue)}</p>
    </div>
    <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {[
        {name:'Revenue', value:summary.totalSales, detail:'YoY '+formatPercent(summary.salesGrowthYoY ?? NaN)},
        {name:'Direct costs', value:summary.cogs, detail:'Cost of goods sold'},
        {name:'Gross profit', value:summary.grossProfit, detail:formatPercent(summary.grossMargin)+' margin'},
        {name:'Operating costs', value:summary.operatingExpenses, detail:formatPercent(summary.opexRatio)+' of revenue'},
        {name:'Net profit', value:summary.netProfit, detail:formatPercent(summary.netMargin)+' margin'}
      ].map(({name,value,detail}) => <div key={name} className="min-w-0 border border-[#dce3dc] bg-white rounded-lg p-4">
        <dt className="text-sm text-[#52635a]">{name}</dt>
        <dd className={'text-xl font-semibold tabular-nums mt-2 '+(value<0?'text-rose-700':'text-[#202b28]')}>{formatCurrency(value)}</dd>
        <p className="text-xs text-[#52635a] mt-1">{detail}</p>
      </div>)}
    </dl>
  </section>
);
