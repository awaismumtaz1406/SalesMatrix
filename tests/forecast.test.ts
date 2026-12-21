import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastRevenue } from '../src/utils/forecast';
const months = Array.from({length:6}, (_, i) => ({dateKey:'2025-'+String(i+1).padStart(2,'0'),sales:(i+1)*100}));
test('baseline uses last three months and honest walk-forward error', () => {
  assert.deepEqual(forecastRevenue(months), {month:'2025-07',expected:500,meanAbsoluteError:200,backtestCount:3,recentMonths:6});
});
test('refuses partial, duplicate, nonfinite or gapped histories', () => {
  assert.equal(forecastRevenue(months.slice(0,5)),null);
  assert.equal(forecastRevenue([months[0],...months]),null);
  assert.equal(forecastRevenue(months.filter((_,i)=>i!==2)),null);
  assert.equal(forecastRevenue([...months,{dateKey:'2025-07',sales:NaN}]),null);
});
test('zero sales is a valid observation, including the December rollover', () => {
  const zero = months.map((_,i)=>({dateKey:'2025-'+String(i+7).padStart(2,'0'),sales:0}));
  assert.equal(forecastRevenue(zero)?.month,'2026-01');
  assert.equal(forecastRevenue(zero)?.expected,0);
});

test('forecast sorts input and uses only the latest contiguous history', () => {
  const older = {dateKey:'2024-01',sales:999999};
  assert.deepEqual(forecastRevenue([older,...months.slice().reverse()]), forecastRevenue(months));
});
test('invalid calendar months and infinite revenue are rejected', () => {
  assert.equal(forecastRevenue([...months,{dateKey:'2025-13',sales:100}]),null);
  assert.equal(forecastRevenue([...months,{dateKey:'2025-07',sales:Infinity}]),null);
});
