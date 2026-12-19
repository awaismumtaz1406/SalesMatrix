import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateKPISummary, getMonthlyTimeline, formatPercent } from '../src/utils/dataAnalytics';
import type { SalesRecord } from '../src/types';
const row = (year: number, sales: number, orderId = 'A'): SalesRecord => ({
 orderId, orderDate: year+'-01-15', year, month:'January', sales, cost: sales/2, cogs:sales/2, operatingExpenses:sales/10, profit:sales/2, quantity:1, discount:0, category:'A', region:'North', salesRep:'Rep'
} as SalesRecord);
test('financial bridge and distinct orders',()=>{
 const k=calculateKPISummary([row(2025,100),row(2025,200)]);
 assert.equal(k.totalSales,300); assert.equal(k.grossProfit,150); assert.equal(k.netProfit,120); assert.equal(k.totalOrders,1); assert.equal(k.avgOrderValue,300);
});
test('matching months compare without annualization',()=>assert.equal(calculateKPISummary([row(2024,100),row(2025,120)]).salesGrowthYoY,20));
test('missing comparison is unavailable',()=>assert.equal(formatPercent(calculateKPISummary([row(2025,100)]).salesGrowthYoY ?? NaN),'N/A'));
test('empty dataset',()=>assert.equal(calculateKPISummary([]).totalSales,0));
test('months in different years stay separate',()=>assert.equal(getMonthlyTimeline([row(2024,100),row(2025,120)]).length,2));
