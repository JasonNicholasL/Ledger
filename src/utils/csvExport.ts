import type { CategoryDef, CurrencyCode, Expense, MonthlyBudget } from '../types/finance';
import { getCurrencyOption } from './format';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvString(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildTransactionsCsv(
  expenses: Expense[],
  categories: CategoryDef[],
  currency: CurrencyCode = 'USD'
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const { decimals, symbol } = getCurrencyOption(currency);
  const headers = [
    'Date',
    'Merchant',
    'Category',
    `Amount (${currency})`,
    'Payment Method',
    'Entry Source',
    'Notes',
    'Line Items',
  ];

  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));

  const rows = sorted.map((exp) => {
    const lineSummary = exp.lineItems?.length
      ? exp.lineItems
          .map((item) => `${item.quantity}x ${item.name} (${symbol}${item.price.toFixed(decimals)})`)
          .join('; ')
      : '';

    return [
      escapeCsvCell(exp.date),
      escapeCsvCell(exp.merchant),
      escapeCsvCell(catMap.get(exp.categoryId) ?? exp.categoryId),
      escapeCsvCell(exp.amount.toFixed(decimals)),
      escapeCsvCell(exp.paymentMethod),
      escapeCsvCell(exp.source === 'receipt' ? 'Receipt Scan' : 'Manual Entry'),
      escapeCsvCell(exp.notes),
      escapeCsvCell(lineSummary),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

export function exportTransactionsCsv(
  expenses: Expense[],
  categories: CategoryDef[],
  filenamePrefix: string,
  currency: CurrencyCode = 'USD'
): void {
  const csv = buildTransactionsCsv(expenses, categories, currency);
  downloadCsvString(`${filenamePrefix}.csv`, csv);
}

export function buildBudgetSummaryCsv(
  month: string,
  expenses: Expense[],
  categories: CategoryDef[],
  budget: MonthlyBudget,
  currency: CurrencyCode = 'USD'
): string {
  const monthExpenses = expenses.filter((e) => e.date.startsWith(month));
  const { decimals } = getCurrencyOption(currency);
  const headers = [
    'Month',
    'Category',
    `Monthly Budget (${currency})`,
    `Actual Spend (${currency})`,
    `Remaining / Variance (${currency})`,
    'Utilization (%)',
    'Transactions',
  ];

  const rows = categories.map((cat) => {
    const catExpenses = monthExpenses.filter((e) => e.categoryId === cat.id);
    const actual = catExpenses.reduce((sum, e) => sum + e.amount, 0);
    const limit = budget.categoryLimits[cat.id] ?? 0;
    const variance = limit - actual;
    const util = limit > 0 ? (actual / limit) * 100 : actual > 0 ? 100 : 0;

    return [
      escapeCsvCell(month),
      escapeCsvCell(cat.name),
      escapeCsvCell(limit.toFixed(decimals)),
      escapeCsvCell(actual.toFixed(decimals)),
      escapeCsvCell(variance.toFixed(decimals)),
      escapeCsvCell(`${util.toFixed(1)}%`),
      escapeCsvCell(catExpenses.length),
    ].join(',');
  });

  const totalActual = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const totalVariance = budget.totalLimit - totalActual;
  const totalUtil =
    budget.totalLimit > 0 ? (totalActual / budget.totalLimit) * 100 : 0;

  rows.push(
    [
      escapeCsvCell(month),
      escapeCsvCell('TOTAL'),
      escapeCsvCell(budget.totalLimit.toFixed(decimals)),
      escapeCsvCell(totalActual.toFixed(decimals)),
      escapeCsvCell(totalVariance.toFixed(decimals)),
      escapeCsvCell(`${totalUtil.toFixed(1)}%`),
      escapeCsvCell(monthExpenses.length),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}

export function exportBudgetSummaryCsv(
  month: string,
  expenses: Expense[],
  categories: CategoryDef[],
  budget: MonthlyBudget,
  currency: CurrencyCode = 'USD'
): void {
  const csv = buildBudgetSummaryCsv(month, expenses, categories, budget, currency);
  downloadCsvString(`clearledger-budget-summary-${month}.csv`, csv);
}
