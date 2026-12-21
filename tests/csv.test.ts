import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCsvToRecords, generateSalesCsv, calculateKPISummary,getRegionalBreakdown} from '../src/utils/dataAnalytics';
test('validates required fields and rejects impossible dates and malformed entries',()=>{
  assert.equal(parseCsvToRecords('Label,Amount\nA,10').records.length,0);
  assert.equal(parseCsvToRecords('Order Date,Sales\n2025-02-30,10').records.length,0);
  assert.equal(parseCsvToRecords('Order Date,Sales\n2025-02-01,nope').records.length,0);
  assert.equal(parseCsvToRecords('Order Date,Sales\n2025-02-01,10\n2025-02-01').records.length,0);
});
test('explicit column mapping, leading zero ID and actual zero values',()=>{
  const {records,errors}=parseCsvToRecords('Invoice,When,Turnover,Direct,Opex\n0001,2025-02-01,0,0,0',{orderDate:'When',sales:'Turnover',cost:'Direct',operatingExpenses:'Opex'});
  assert.deepEqual(errors,[]);
  assert.equal(records[0].orderId,'0001');
  assert.equal(records[0].sales,0);
  assert.equal(records[0].cogs,0);
  assert.equal(records[0].operatingExpenses,0);
});
test('CSV export preserves operating costs and escapes quotes',()=>{
  const {records}=parseCsvToRecords('Order Date,Sales,Cost,Opex,Customer Name,Region\n2025-02-01,100,30,7,"Alice, Inc.",__proto__');
  assert.equal(records.length,1);
  const returned=parseCsvToRecords(generateSalesCsv(records));
  assert.deepEqual(returned.errors,[]);
  assert.equal(returned.records[0].customerName,'Alice, Inc.');
  assert.equal(calculateKPISummary(returned.records).netProfit,63);
  assert.equal(getRegionalBreakdown(returned.records)[0].region,'__proto__');
});
test('explicit unit-cost columns scale by quantity, and spreadsheet formula cells are neutralized',()=>{
  const {records}=parseCsvToRecords('Order Date,Quantity,Unit Price,Unit Cost,Customer Name\n2025-01-01,2,100,30,=2+2');
  assert.equal(records[0].sales,200);
  assert.equal(records[0].cogs,60);
  assert.ok(generateSalesCsv(records).includes("\"'=2+2\""));
});
