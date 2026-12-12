import React, { useMemo } from 'react';
import { Receipt, Plus, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { CategoryDef, CurrencyCode, Expense, MonthlyBudget } from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthKey,
  getDaysInMonth,
  shiftMonthKey,
} from '../utils/format';
import {
  CategoryBudgetBars,
  CategoryShareRing,
  DailyBurnChart,
} from './SpendingCharts';

interface OverviewViewProps {
  month: string;
  expenses: Expense[];
  allExpenses: Expense[];
  categories: CategoryDef[];
  budget: MonthlyBudget;
  currency: CurrencyCode;
  onAddExpense: () => void;
  onScanReceipt: () => void;
  onViewTransactions: (categoryId?: string) => void;
  onManageBudgets: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  month,
  expenses,
  allExpenses,
  categories,
  budget,
  currency,
  onAddExpense,
  onScanReceipt,
  onViewTransactions,
  onManageBudgets,
}) => {
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const metrics = useMemo(() => {
    const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
    const prevMonth = shiftMonthKey(month, -1);
    const prevSpent = allExpenses
      .filter((e) => e.date.startsWith(prevMonth))
      .reduce((sum, e) => sum + e.amount, 0);

    const remaining = budget.totalLimit - totalSpent;
    const usedPct =
      budget.totalLimit > 0 ? (totalSpent / budget.totalLimit) * 100 : 0;

    const daysInMonth = getDaysInMonth(month);
    const currentMonth = getCurrentMonthKey();
    const elapsedDays =
      month === currentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
    const dailyAvg = totalSpent / elapsedDays;
    const targetDaily = budget.totalLimit / daysInMonth;

    const byCat = new Map<string, number>();
    for (const exp of expenses) {
      byCat.set(exp.categoryId, (byCat.get(exp.categoryId) ?? 0) + exp.amount);
    }

    let topCatId: string | null = null;
    let topCatAmount = 0;
    for (const [cid, amt] of byCat.entries()) {
      if (amt > topCatAmount) {
        topCatAmount = amt;
        topCatId = cid;
      }
    }

    const topCat = topCatId ? categoryMap.get(topCatId) ?? null : null;
    const momDeltaPct =
      prevSpent > 0 ? ((totalSpent - prevSpent) / prevSpent) * 100 : null;

    return {
      totalSpent,
      prevSpent,
      momDeltaPct,
      remaining,
      usedPct,
      dailyAvg,
      targetDaily,
      topCat,
      topCatAmount,
    };
  }, [month, expenses, allExpenses, budget.totalLimit, categoryMap]);

  const recentExpenses = useMemo(() => {
    return [...expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
  }, [expenses]);

  const overBudget = metrics.remaining < 0;
  const nearBudget = !overBudget && metrics.usedPct >= 85;

  return (
    <div className="space-y-6">
      {/* Workspace Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {formatMonthLabel(month)} Overview
          </h2>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onScanReceipt}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            Scan Receipt
          </button>
          <button
            type="button"
            onClick={onAddExpense}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* 4-Column Divided KPI Bar (No nested cards) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Spent</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {formatCurrency(metrics.totalSpent, currency)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {metrics.momDeltaPct !== null ? (
              <>
                {metrics.momDeltaPct <= 0 ? (
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                )}
                <span className="font-mono tabular-nums">
                  {Math.abs(metrics.momDeltaPct).toFixed(1)}% vs prior month
                </span>
              </>
            ) : (
              <span>{expenses.length} recorded transactions</span>
            )}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Monthly Budget</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {formatCurrency(budget.totalLimit, currency, false)}
          </div>
          <div
            className={`mt-2 text-xs font-medium font-mono tabular-nums ${
              overBudget
                ? 'text-red-700 dark:text-red-400'
                : nearBudget
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {overBudget
              ? `Over by ${formatCurrency(Math.abs(metrics.remaining), currency)}`
              : `${formatCurrency(metrics.remaining, currency)} remaining (${metrics.usedPct.toFixed(0)}% used)`}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily Spend Rate</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1.5">
            {formatCurrency(metrics.dailyAvg, currency)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Target pace: {formatCurrency(metrics.targetDaily, currency)} / day
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Largest Category</div>
          <div className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 mt-1.5 truncate">
            {metrics.topCat ? metrics.topCat.name : 'No data yet'}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {metrics.topCat
              ? `${formatCurrency(metrics.topCatAmount, currency)} · ${(
                  (metrics.topCatAmount / Math.max(1, metrics.totalSpent)) *
                  100
                ).toFixed(0)}% of month`
              : 'Log or scan an expense'}
          </div>
        </div>
      </div>

      {/* Empty State Banner if Month Has Zero Expenses */}
      {expenses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            No expenses recorded for {formatMonthLabel(month)}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
            Scan a paper or digital receipt to auto-extract items and category, or enter an expense manually to populate your charts.
          </p>
          <div className="flex items-center justify-center gap-3 mt-5">
            <button
              type="button"
              onClick={onScanReceipt}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              Scan First Receipt
            </button>
            <button
              type="button"
              onClick={onAddExpense}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log Manual Entry
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Primary Visual Charts Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7">
              <DailyBurnChart
                month={month}
                expenses={expenses}
                budget={budget}
                currency={currency}
              />
            </div>
            <div className="lg:col-span-5">
              <CategoryShareRing
                expenses={expenses}
                categories={categories}
                currency={currency}
                onSelectCategory={(cid) => onViewTransactions(cid)}
              />
            </div>
          </div>

          {/* Budget Tracking + Recent Transactions Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <CategoryBudgetBars
                categories={categories}
                expenses={expenses}
                budget={budget}
                currency={currency}
                onSelectCategory={(cid) => onViewTransactions(cid)}
                onManageBudgets={onManageBudgets}
              />
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Recent Entries
                </h3>
                <button
                  type="button"
                  onClick={() => onViewTransactions()}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View All →
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentExpenses.map((exp) => {
                  const cat = categoryMap.get(exp.categoryId);
                  return (
                    <div
                      key={exp.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {exp.merchant}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <span className="font-mono tabular-nums">
                            {formatShortDate(exp.date)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{cat?.name ?? exp.categoryId}</span>
                          {exp.source === 'receipt' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-teal-700 dark:text-teal-400 font-medium">Scanned</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                        {formatCurrency(exp.amount, currency)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
