export type MonthlyRevenue = { dateKey: string; sales: number };
export type RevenueForecast = {
  month: string;
  expected: number;
  meanAbsoluteError: number;
  backtestCount: number;
  recentMonths: number;
};

const monthIndex = (key: string) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key);
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : NaN;
};
const monthKey = (index: number) => `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`;
const mean = (values: number[]) => values.reduce((sum, n) => sum + n, 0) / values.length;

/** Three-month moving-average baseline. Backtest each month using only preceding observations.
 * Missing months are not silently treated as zero. Only the latest contiguous run is eligible.
 */
export function forecastRevenue(timeline: MonthlyRevenue[]): RevenueForecast | null {
  const sorted = timeline.map(row => ({ index: monthIndex(row.dateKey), value: row.sales }))
    .sort((a, b) => a.index - b.index);
  if (sorted.some(row => !Number.isFinite(row.index) || !Number.isFinite(row.value))) return null;
  let start = 0;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].index === sorted[i - 1].index) return null;
    if (sorted[i].index !== sorted[i - 1].index + 1) start = i;
  }
  const recent = sorted.slice(start);
  if (recent.length < 6) return null;
  const values = recent.map(row => row.value);
  const errors = values.slice(3).map((actual, i) => Math.abs(actual - mean(values.slice(i, i + 3))));
  return {
    month: monthKey(recent[recent.length - 1].index + 1),
    expected: mean(values.slice(-3)),
    meanAbsoluteError: mean(errors),
    backtestCount: errors.length,
    recentMonths: recent.length,
  };
}
