import Papa from 'papaparse';
import { 
  SalesRecord, 
  DashboardFilter, 
  KPISummary, 
  ColumnMetadata, 
  AggregationType
} from '../types';
import { enrichRecord, generateSalesCsv } from '../data/defaultSalesData';

export { generateSalesCsv };

export const formatCurrency = (val: number): string => {
  if (Math.abs(val) >= 1_000_000) {
    return `$${(val / 1_000_000).toFixed(2)}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `$${(val / 1_000).toFixed(1)}K`;
  }
  return `$${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
};

export const formatNumber = (val: number): string => {
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${(val / 1_000).toFixed(1)}k`;
  }
  return val.toLocaleString('en-US');
};

export const formatPercent = (val: number): string => {
  return Number.isFinite(val) ? `${val.toFixed(1)}%` : 'N/A';
};

// Filter records based on active dashboard filters
export const filterRecords = (records: SalesRecord[], filter: DashboardFilter): SalesRecord[] => {
  return records.filter(item => {
    // 1. Date range filter
    if (filter.dateRange !== 'all') {
      const year = item.year;
      const quarter = item.quarter;
      if (filter.dateRange === '2024' && year !== 2024) return false;
      if (filter.dateRange === '2025' && year !== 2025) return false;
      if (filter.dateRange === 'q1' && !quarter.startsWith('Q1')) return false;
      if (filter.dateRange === 'q2' && !quarter.startsWith('Q2')) return false;
      if (filter.dateRange === 'q3' && !quarter.startsWith('Q3')) return false;
      if (filter.dateRange === 'q4' && !quarter.startsWith('Q4')) return false;
    }

    if (filter.minSales !== undefined && item.sales < filter.minSales) return false;
    if (filter.maxSales !== undefined && item.sales > filter.maxSales) return false;

    // 2. Region filter
    if (filter.regions.length > 0 && !filter.regions.includes(item.region)) {
      return false;
    }

    // 3. Category filter
    if (filter.categories.length > 0 && !filter.categories.includes(item.category)) {
      return false;
    }

    // 4. Sales Rep filter
    if (filter.salesReps.length > 0 && !filter.salesReps.includes(item.salesRep)) {
      return false;
    }

    // 5. Customer Segment filter
    if (filter.customerSegments.length > 0 && !filter.customerSegments.includes(item.customerSegment)) {
      return false;
    }

    // 6. Order Status filter
    if (filter.orderStatuses.length > 0 && !filter.orderStatuses.includes(item.orderStatus)) {
      return false;
    }

    // 7. Search query filter
    if (filter.searchQuery.trim()) {
      const query = filter.searchQuery.toLowerCase();
      const match = 
        item.customerName?.toLowerCase().includes(query) ||
        item.orderId?.toLowerCase().includes(query) ||
        item.productName?.toLowerCase().includes(query) ||
        item.salesRep?.toLowerCase().includes(query) ||
        item.category?.toLowerCase().includes(query) ||
        item.subCategory?.toLowerCase().includes(query) ||
        item.region?.toLowerCase().includes(query) ||
        item.country?.toLowerCase().includes(query);
      if (!match) return false;
    }

    return true;
  });
};

// Calculate all top-level KPI metrics
export const calculateKPISummary = (records: SalesRecord[]): KPISummary => {
  if (records.length === 0) {
    return {
      totalSales: 0,
      cogs: 0,
      grossProfit: 0,
      grossMargin: 0,
      operatingExpenses: 0,
      opexRatio: 0,
      netProfit: 0,
      netMargin: 0,
      totalProfit: 0,
      overallMargin: 0,
      totalOrders: 0,
      totalUnits: 0,
      avgOrderValue: 0,
      avgDiscount: 0,
      topCategory: { name: 'N/A', sales: 0, share: 0 },
      topRegion: { name: 'N/A', sales: 0, share: 0 },
      topSalesRep: { name: 'N/A', sales: 0, deals: 0 },
      salesGrowthYoY: Number.NaN
    };
  }

  const totalSales = records.reduce((acc, r) => acc + (r.sales || 0), 0);
  const cogs = records.reduce((acc, r) => acc + (r.cogs !== undefined ? r.cogs : (r.cost || 0)), 0);
  const grossProfit = totalSales - cogs;
  const grossMargin = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;

  const operatingExpenses = records.reduce((acc, r) => acc + (r.operatingExpenses !== undefined ? r.operatingExpenses : (r.sales * 0.16)), 0);
  const opexRatio = totalSales > 0 ? (operatingExpenses / totalSales) * 100 : 0;

  const netProfit = grossProfit - operatingExpenses;
  const netMargin = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

  const totalUnits = records.reduce((acc, r) => acc + (r.quantity || 0), 0);
  const totalDiscount = records.reduce((acc, r) => acc + (r.discount || 0), 0);
  const totalOrders = new Set(records.map(r => r.orderId)).size;

  const overallMargin = grossMargin;
  const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
  const avgDiscount = totalOrders > 0 ? (totalDiscount / records.length) * 100 : 0;

  // Top Category
  const categorySalesMap: Record<string, number> = Object.create(null);
  records.forEach(r => {
    categorySalesMap[r.category] = (categorySalesMap[r.category] || 0) + r.sales;
  });
  let topCatName = 'N/A';
  let topCatSales = 0;
  for (const [cat, sales] of Object.entries(categorySalesMap)) {
    if (sales > topCatSales) {
      topCatSales = sales;
      topCatName = cat;
    }
  }

  // Top Region
  const regionSalesMap: Record<string, number> = Object.create(null);
  records.forEach(r => {
    regionSalesMap[r.region] = (regionSalesMap[r.region] || 0) + r.sales;
  });
  let topRegName = 'N/A';
  let topRegSales = 0;
  for (const [reg, sales] of Object.entries(regionSalesMap)) {
    if (sales > topRegSales) {
      topRegSales = sales;
      topRegName = reg;
    }
  }

  // Top Sales Rep
  const repMap: Record<string, { sales: number; count: number }> = Object.create(null);
  records.forEach(r => {
    if (!repMap[r.salesRep]) repMap[r.salesRep] = { sales: 0, count: 0 };
    repMap[r.salesRep].sales += r.sales;
    repMap[r.salesRep].count += 1;
  });
  let topRepName = 'N/A';
  let topRepSales = 0;
  let topRepDeals = 0;
  for (const [rep, stats] of Object.entries(repMap)) {
    if (stats.sales > topRepSales) {
      topRepSales = stats.sales;
      topRepDeals = stats.count;
      topRepName = rep;
    }
  }

  // Compare matching observed calendar months in consecutive years.
  const years = [...new Set(records.map(r => r.year))].sort((a,b) => b-a);
  const latest = years[0];
  const current = records.filter(r => r.year === latest);
  const previous = records.filter(r => r.year === latest - 1);
  const months = new Set(previous.map(r => r.orderDate.slice(5,7)));
  const common = new Set(current.map(r => r.orderDate.slice(5,7)).filter(m => months.has(m)));
  const priorSales = previous.filter(r => common.has(r.orderDate.slice(5,7))).reduce((sum,r) => sum+r.sales,0);
  const currentSales = current.filter(r => common.has(r.orderDate.slice(5,7))).reduce((sum,r) => sum+r.sales,0);
  const salesGrowthYoY = priorSales > 0 ? (currentSales-priorSales)/priorSales*100 : Number.NaN;

  return {
    totalSales,
    cogs,
    grossProfit,
    grossMargin,
    operatingExpenses,
    opexRatio,
    netProfit,
    netMargin,
    totalProfit: grossProfit,
    overallMargin: grossMargin,
    totalOrders,
    totalUnits,
    avgOrderValue,
    avgDiscount,
    topCategory: {
      name: topCatName,
      sales: topCatSales,
      share: totalSales > 0 ? (topCatSales / totalSales) * 100 : 0
    },
    topRegion: {
      name: topRegName,
      sales: topRegSales,
      share: totalSales > 0 ? (topRegSales / totalSales) * 100 : 0
    },
    topSalesRep: {
      name: topRepName,
      sales: topRepSales,
      deals: topRepDeals
    },
    salesGrowthYoY
  };
};

// Monthly timeline aggregator
export const getMonthlyTimeline = (records: SalesRecord[]) => {
  const map: Record<string, { month: string; dateKey: string; sales: number; profit: number; orders: number; quantity: number }> = Object.create(null);
  
  // Sort records chronologically
  const sorted = [...records].sort((a, b) => new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime());

  sorted.forEach(r => {
    const key = r.orderDate.substring(0, 7);
    if (!map[key]) {
      map[key] = {
        month: key,
        dateKey: r.orderDate.substring(0, 7),
        sales: 0,
        profit: 0,
        orders: 0,
        quantity: 0
      };
    }
    map[key].sales += r.sales;
    map[key].profit += (r.sales - (r.cogs ?? r.cost ?? 0));
    map[key].orders += 1;
    map[key].quantity += r.quantity;
  });

  return Object.values(map).map(m => ({
    ...m,
    margin: m.sales > 0 ? Math.round((m.profit / m.sales) * 1000) / 10 : 0
  }));
};

// Category distribution
export const getCategoryBreakdown = (records: SalesRecord[]) => {
  const map: Record<string, { category: string; sales: number; profit: number; quantity: number; deals: number }> = Object.create(null);
  const totalSales = records.reduce((sum, r) => sum + r.sales, 0);

  records.forEach(r => {
    if (!map[r.category]) {
      map[r.category] = { category: r.category, sales: 0, profit: 0, quantity: 0, deals: 0 };
    }
    map[r.category].sales += r.sales;
    map[r.category].profit += (r.sales - (r.cogs ?? r.cost ?? 0));
    map[r.category].quantity += r.quantity;
    map[r.category].deals += 1;
  });

  return Object.values(map)
    .sort((a, b) => b.sales - a.sales)
    .map(item => ({
      ...item,
      share: totalSales > 0 ? Math.round((item.sales / totalSales) * 1000) / 10 : 0,
      margin: item.sales > 0 ? Math.round((item.profit / item.sales) * 1000) / 10 : 0
    }));
};

// Regional breakdown
export const getRegionalBreakdown = (records: SalesRecord[]) => {
  const map: Record<string, { region: string; sales: number; profit: number; deals: number; topCountry: string; countries: Record<string, number> }> = Object.create(null);
  const totalSales = records.reduce((sum, r) => sum + r.sales, 0);

  records.forEach(r => {
    if (!map[r.region]) {
      map[r.region] = { region: r.region, sales: 0, profit: 0, deals: 0, topCountry: '', countries: Object.create(null) };
    }
    map[r.region].sales += r.sales;
    map[r.region].profit += (r.sales - (r.cogs ?? r.cost ?? 0));
    map[r.region].deals += 1;
    map[r.region].countries[r.country] = (map[r.region].countries[r.country] || 0) + r.sales;
  });

  return Object.values(map)
    .map(item => {
      let bestCountry = '';
      let bestCountrySales = 0;
      for (const [c, s] of Object.entries(item.countries)) {
        if (s > bestCountrySales) {
          bestCountrySales = s;
          bestCountry = c;
        }
      }
      return {
        region: item.region,
        sales: Math.round(item.sales),
        profit: Math.round(item.profit),
        deals: item.deals,
        topCountry: bestCountry,
        margin: item.sales > 0 ? Math.round((item.profit / item.sales) * 1000) / 10 : 0,
        share: totalSales > 0 ? Math.round((item.sales / totalSales) * 1000) / 10 : 0
      };
    })
    .sort((a, b) => b.sales - a.sales);
};

// Sales Rep leaderboard
export const getSalesRepLeaderboard = (records: SalesRecord[]) => {
  const map: Record<string, { 
    name: string; 
    sales: number; 
    profit: number; 
    deals: number; 
    avgDiscount: number; 
    totalDiscount: number;
    topCategory: string;
    categories: Record<string, number>;
  }> = Object.create(null);

  records.forEach(r => {
    if (!map[r.salesRep]) {
      map[r.salesRep] = {
        name: r.salesRep,
        sales: 0,
        profit: 0,
        deals: 0,
        avgDiscount: 0,
        totalDiscount: 0,
        topCategory: '',
        categories: Object.create(null)
      };
    }
    const rep = map[r.salesRep];
    rep.sales += r.sales;
    rep.profit += (r.sales - (r.cogs ?? r.cost ?? 0));
    rep.deals += 1;
    rep.totalDiscount += r.discount || 0;
    rep.categories[r.category] = (rep.categories[r.category] || 0) + r.sales;
  });

  return Object.values(map)
    .map(rep => {
      let bestCat = '';
      let bestCatSales = 0;
      for (const [cat, s] of Object.entries(rep.categories)) {
        if (s > bestCatSales) {
          bestCatSales = s;
          bestCat = cat;
        }
      }
      return {
        name: rep.name,
        sales: Math.round(rep.sales),
        profit: Math.round(rep.profit),
        deals: rep.deals,
        aov: rep.deals > 0 ? Math.round(rep.sales / rep.deals) : 0,
        margin: rep.sales > 0 ? Math.round((rep.profit / rep.sales) * 1000) / 10 : 0,
        avgDiscount: rep.deals > 0 ? Math.round((rep.totalDiscount / rep.deals) * 1000) / 10 : 0,
        topCategory: bestCat
      };
    })
    .sort((a, b) => b.sales - a.sales);
};

// Discount vs Profit Margin correlation scatter data
export const getScatterCorrelationData = (records: SalesRecord[]) => {
  return records.map(r => ({
    orderId: r.orderId,
    productName: r.productName,
    category: r.category,
    region: r.region,
    discount: Math.round((r.discount || 0) * 1000) / 10,
    profitMargin: Math.round((r.profitMargin || 0) * 10) / 10,
    sales: Math.round(r.sales),
    profit: Math.round(r.sales - (r.cogs ?? r.cost ?? 0)),
    quantity: r.quantity
  }));
};

// Cross-tab Matrix: Region x Category
export const getRegionCategoryMatrix = (records: SalesRecord[]) => {
  const regions = Array.from(new Set(records.map(r => r.region)));
  const categories = Array.from(new Set(records.map(r => r.category)));

  const matrix: Record<string, Record<string, { sales: number; profit: number; count: number }>> = Object.create(null);
  
  regions.forEach(r => {
    matrix[r] = Object.create(null);
    categories.forEach(c => {
      matrix[r][c] = { sales: 0, profit: 0, count: 0 };
    });
  });

  records.forEach(r => {
    if (matrix[r.region] && matrix[r.region][r.category]) {
      matrix[r.region][r.category].sales += r.sales;
      matrix[r.region][r.category].profit += (r.sales - (r.cogs ?? r.cost ?? 0));
      matrix[r.region][r.category].count += 1;
    }
  });

  return { regions, categories, matrix };
};

// Pareto analysis (sorted descending cumulative share)
export const getParetoAnalysis = (records: SalesRecord[], groupBy: 'productName' | 'subCategory' | 'customerName') => {
  const map: Record<string, number> = Object.create(null);
  const totalSales = records.reduce((sum, r) => sum + r.sales, 0);

  records.forEach(r => {
    const key = String(r[groupBy] || 'Unknown');
    map[key] = (map[key] || 0) + r.sales;
  });

  const sorted = Object.entries(map)
    .map(([name, sales]) => ({ name, sales }))
    .sort((a, b) => b.sales - a.sales);

  let cumulative = 0;
  return sorted.map(item => {
    cumulative += item.sales;
    return {
      name: item.name,
      sales: Math.round(item.sales),
      cumulativeShare: totalSales > 0 ? Math.round((cumulative / totalSales) * 1000) / 10 : 0
    };
  });
};

// Generic Aggregator for custom Chart Studio Builder
export const aggregateData = (
  records: SalesRecord[],
  dimKey: string,
  metricKey: string,
  aggregation: AggregationType,
  groupByKey?: string
) => {
  const groupMap: Record<string, any> = Object.create(null);

  records.forEach(r => {
    const dimVal = String(r[dimKey] || 'Other');
    const metricVal = Number(r[metricKey]) || 0;

    if (!groupMap[dimVal]) {
      groupMap[dimVal] = {
        name: dimVal,
        values: [] as number[],
        count: 0,
        subGroups: Object.create(null) as Record<string, number>
      };
    }

    groupMap[dimVal].values.push(metricVal);
    groupMap[dimVal].count += 1;

    if (groupByKey) {
      const subVal = String(r[groupByKey] || 'Other');
      groupMap[dimVal].subGroups[subVal] = (groupMap[dimVal].subGroups[subVal] || 0) + metricVal;
    }
  });

  return Object.values(groupMap).map((item: any) => {
    let resultMetric = 0;
    const vals: number[] = item.values;

    if (aggregation === 'sum') {
      resultMetric = vals.reduce((a, b) => a + b, 0);
    } else if (aggregation === 'avg') {
      resultMetric = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    } else if (aggregation === 'count') {
      resultMetric = item.count;
    } else if (aggregation === 'max') {
      resultMetric = vals.length > 0 ? Math.max(...vals) : 0;
    } else if (aggregation === 'min') {
      resultMetric = vals.length > 0 ? Math.min(...vals) : 0;
    }

    return {
      name: item.name,
      value: Math.round(resultMetric * 100) / 100,
      count: item.count,
      ...item.subGroups
    };
  });
};

// Header aliases are explicit, and the import preview can override financial/date mappings.
export const csvMappingFields = {
  orderDate: ['order date','order_date','date','transaction date','time'],
  sales: ['sales','revenue','total','amount','total sales'],
  quantity: ['quantity','qty','units','count'],
  unitPrice: ['unit price','price','unit_price','unitprice'],
  cost: ['cost','cogs','total cost','cost of goods sold'],
  operatingExpenses: ['operating expenses','opex','expenses'],
} as const;
export type CsvMapping = Partial<Record<keyof typeof csvMappingFields,string>>;

export const inspectCsvMapping = (csv: string) => {
  const first = Papa.parse<string[]>(csv, {header:false, preview:1, skipEmptyLines:'greedy'}).data[0] ?? [];
  const headers = first.map(value=>String(value).trim());
  const mapping: CsvMapping = {};
  for (const field of Object.keys(csvMappingFields) as Array<keyof typeof csvMappingFields>) {
    mapping[field] = headers.find(header => (csvMappingFields[field] as readonly string[]).includes(header.toLowerCase())) ?? '';
  }
  return { headers, mapping };
};

// Reject ambiguous and malformed inputs rather than manufacturing dates or sales.
export const parseCsvToRecords = (csvString: string, provided?: CsvMapping): { records: SalesRecord[]; errors: string[] } => {
  if (csvString.length > 10 * 1024 * 1024) return {records:[], errors:['CSV exceeds 10 MB limit.']};
  const result = Papa.parse<Record<string,string>>(csvString, {
    header: true, skipEmptyLines: 'greedy', dynamicTyping: false,
    transformHeader: value=>value.trim(),
  });
  const errors = result.errors.map(e => `CSV row ${(e.row ?? 0)+2}: ${e.message}`);
  const headers = result.meta.fields ?? [];
  if (new Set(headers.map(h=>h.toLowerCase())).size !== headers.length || Object.keys((result.meta as {renamedHeaders?:Record<string,string>}).renamedHeaders ?? {}).length) {
    errors.push('Duplicate CSV headers must be renamed.');
  }
  const mapping = {...inspectCsvMapping(csvString).mapping,...provided};
  const chosen = Object.values(mapping).filter(Boolean);
  if (chosen.some(h=>!headers.includes(h)) || new Set(chosen).size !== chosen.length) errors.push('Each mapped field must use a distinct existing column.');
  if (!mapping.orderDate || (!mapping.sales && !(mapping.quantity && mapping.unitPrice))) errors.push('Map an order date and revenue, or quantity and unit price.');
  if (!result.data.length) errors.push('No data rows found.');
  if (result.data.length > 50000) errors.push('Import at most 50,000 rows at a time.');
  if (errors.length) return {records:[],errors};

  const mapField = (row: Record<string,string>, candidates: string[]) => {
    const key = headers.find(h=>candidates.includes(h.toLowerCase()));
    return key ? String(row[key] ?? '').trim() : '';
  };
  const cleanNum = (raw: unknown) => {
    const value = String(raw ?? '').trim();
    if (!value) return undefined;
    const normalized = value.replace(/^\$/,'').replace(/,/g,'');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return NaN;
    const n = Number(normalized);
    return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : NaN;
  };
  const validDate = (raw: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
    const date = new Date(raw+'T00:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === raw;
  };
  const parsed: SalesRecord[] = [];
  for (const [idx,row] of result.data.entries()) {
    const number = (field: keyof typeof csvMappingFields) => cleanNum(mapping[field] ? row[mapping[field]!] : undefined);
    const orderDate = row[mapping.orderDate!]?.trim() ?? '';
    const rawSales = number('sales');
    const rawQty = number('quantity') ?? 1;
    const rawPrice = number('unitPrice') ?? (rawSales !== undefined && rawQty !== 0 ? rawSales/rawQty : 0);
    const rawCost = number('cost');
    const unitCost = !mapping.cost ? cleanNum(mapField(row,['unit cost'])) : undefined;
    const rawOpex = number('operatingExpenses');
    const discountValue = mapField(row,['discount','discount %','discount_rate']);
    const discountNumber = cleanNum(discountValue.replace(/%$/,'')) ?? 0;
    const normalizedDiscount = discountValue.endsWith('%') || discountNumber > 1 ? discountNumber/100 : discountNumber;
    const sales = rawSales ?? rawQty * rawPrice * (1-normalizedDiscount);
    const cost = rawCost ?? (unitCost !== undefined ? unitCost * rawQty : sales*0.55);
    if (!validDate(orderDate) ||
       (mapping.sales ? rawSales === undefined : number('quantity') === undefined || number('unitPrice') === undefined) ||
       [sales,rawQty,rawPrice,cost,rawOpex ?? 0,normalizedDiscount].some(n=>!Number.isFinite(n)) ||
       rawQty < 0 || (mapping.unitPrice && rawPrice < 0) || normalizedDiscount < 0 || normalizedDiscount > 1) {
      errors.push(`Row ${idx+2}: invalid date (use YYYY-MM-DD), missing revenue inputs, or invalid numeric value.`);
      continue;
    }
    parsed.push(enrichRecord({
      orderId: mapField(row,['order id','order_id','id','transaction id','invoice']) || `ORD-${1000+idx}`,
      orderDate,
      customerName: mapField(row,['customer name','customer','client','account name','buyer']) || 'Unknown customer',
      customerSegment: mapField(row,['customer segment','segment','tier']) || 'Unspecified',
      region: mapField(row,['region','territory','market','area']) || 'Unspecified',
      country: mapField(row,['country','nation','location']) || 'Unspecified',
      category: mapField(row,['category','product category','department','line']) || 'Unspecified',
      subCategory: mapField(row,['sub-category','sub category','subcategory','sub_category']) || 'Unspecified',
      productName: mapField(row,['product name','product','item','sku','description']) || 'Unspecified',
      salesRep: mapField(row,['sales rep','rep','representative','account executive','owner','seller']) || 'Unassigned',
      quantity:rawQty, unitPrice:rawPrice, discount:normalizedDiscount, sales, cost,
      operatingExpenses:rawOpex,
      paymentMethod:mapField(row,['payment method','payment','method','terms']) || 'Unspecified',
      orderStatus:mapField(row,['order status','status','fulfillment']) || 'Completed',
    }));
  }
  return errors.length ? {records:[],errors} : {records:parsed,errors:[]};
};

// Inspect CSV column metadata
export const extractColumnMetadata = (records: SalesRecord[]): ColumnMetadata[] => {
  if (records.length === 0) return [];
  const sample = records[0];
  const keys = Object.keys(sample);

  return keys.map(key => {
    const values = records.map(r => r[key]).filter(v => v !== null && v !== undefined);
    const isNum = typeof sample[key] === 'number';
    const isDate = key.toLowerCase().includes('date');
    const uniqueVals = Array.from(new Set(values.map(String)));

    let min: number | undefined;
    let max: number | undefined;
    let sum: number | undefined;

    if (isNum) {
      const numVals = values as number[];
      min = Math.min(...numVals);
      max = Math.max(...numVals);
      sum = numVals.reduce((a, b) => a + b, 0);
    }

    return {
      key,
      label: key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()),
      type: isNum ? 'number' : (isDate ? 'date' : 'string'),
      isNumeric: isNum,
      isDate,
      isCategorical: !isNum && !isDate && uniqueVals.length <= 50,
      uniqueValuesCount: uniqueVals.length,
      uniqueValues: uniqueVals.slice(0, 15),
      min,
      max,
      sum
    };
  });
};
