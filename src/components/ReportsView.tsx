import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import type { CategoryDef, CurrencyCode, Expense, MonthlyBudget } from '../types/finance';
import { formatCurrency, formatMonthLabel } from '../utils/format';
import {
  exportBudgetSummaryCsv,
  exportTransactionsCsv,
} from '../utils/csvExport';

interface ReportsViewProps {
  month: string;
  monthExpenses: Expense[];
  allExpenses: Expense[];
  categories: CategoryDef[];
  budget: MonthlyBudget;
  currency: CurrencyCode;
  onClearAllData: () => void;
  onRestoreSampleData: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  month,
  monthExpenses,
  allExpenses,
  categories,
  budget,
  currency,
  onClearAllData,
  onRestoreSampleData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const summaryRows = useMemo(() => {
    return categories.map((cat) => {
      const catExps = monthExpenses.filter((e) => e.categoryId === cat.id);
      const actual = catExps.reduce((sum, e) => sum + e.amount, 0);
      const limit = budget.categoryLimits[cat.id] ?? 0;
      const variance = limit - actual;
      const util = limit > 0 ? (actual / limit) * 100 : actual > 0 ? 100 : 0;
      return {
        cat,
        count: catExps.length,
        limit,
        actual,
        variance,
        util,
      };
    });
  }, [categories, monthExpenses, budget]);

  const totalActual = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          CSV Reports &amp; Statements
        </h2>
      </div>

      {/* Export Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Monthly Transactions CSV
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Every expense in {formatMonthLabel(month)} including merchant, category, payment method, and itemized receipt lines.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {monthExpenses.length} rows
            </span>
            <button
              type="button"
              disabled={monthExpenses.length === 0}
              onClick={() =>
                exportTransactionsCsv(
                  monthExpenses,
                  categories,
                  `clearledger-expenses-${month}`,
                  currency
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Budget Variance CSV
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Category-by-category comparison of monthly budgets, actual spending, remaining variance, and utilization %.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {categories.length} categories
            </span>
            <button
              type="button"
              onClick={() =>
                exportBudgetSummaryCsv(month, monthExpenses, categories, budget, currency)
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Full Ledger Archive CSV
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Complete historical archive across all recorded months for tax prep, accounting, or external backup.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {allExpenses.length} total rows
            </span>
            <button
              type="button"
              disabled={allExpenses.length === 0}
              onClick={() =>
                exportTransactionsCsv(
                  allExpenses,
                  categories,
                  'clearledger-full-archive',
                  currency
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
          </div>
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {formatMonthLabel(month)} Budget Summary Preview
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Category</th>
                <th className="py-3 px-5 text-right">Entries</th>
                <th className="py-3 px-5 text-right">Monthly Budget</th>
                <th className="py-3 px-5 text-right">Actual Spend</th>
                <th className="py-3 px-5 text-right">Variance</th>
                <th className="py-3 px-5 text-right">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {summaryRows.map((row) => (
                <tr key={row.cat.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                  <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">{row.cat.name}</td>
                  <td className="py-3 px-5 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {row.count}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatCurrency(row.limit, currency)}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium">
                    {formatCurrency(row.actual, currency)}
                  </td>
                  <td
                    className={`py-3 px-5 text-right font-mono tabular-nums font-medium ${
                      row.variance < 0
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {row.variance >= 0
                      ? `+${formatCurrency(row.variance, currency)}`
                      : formatCurrency(row.variance, currency)}
                  </td>
                  <td className="py-3 px-5 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {row.util.toFixed(1)}%
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-50/90 dark:bg-slate-800/70 font-semibold border-t border-slate-200 dark:border-slate-700">
                <td className="py-3.5 px-5 text-slate-900 dark:text-slate-100">Total</td>
                <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                  {monthExpenses.length}
                </td>
                <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(budget.totalLimit, currency)}
                </td>
                <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(totalActual, currency)}
                </td>
                <td
                  className={`py-3.5 px-5 text-right font-mono tabular-nums ${
                    budget.totalLimit - totalActual < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {budget.totalLimit - totalActual >= 0
                    ? `+${formatCurrency(budget.totalLimit - totalActual, currency)}`
                    : formatCurrency(budget.totalLimit - totalActual, currency)}
                </td>
                <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums text-slate-800 dark:text-slate-200">
                  {budget.totalLimit > 0
                    ? `${((totalActual / budget.totalLimit) * 100).toFixed(1)}%`
                    : '0.0%'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Local Storage Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
          Local Ledger Data
        </h3>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRestoreSampleData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Sample Data
          </button>
          {confirmClear ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-100 dark:hover:bg-red-950 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Data
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
