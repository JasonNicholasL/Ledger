import React, { useMemo, useState } from 'react';
import type { CategoryDef, CurrencyCode, Expense, MonthlyBudget } from '../types/finance';
import { formatCurrency, getCurrentMonthKey, getCurrencySymbol, getDaysInMonth } from '../utils/format';

interface DailyBurnChartProps {
  month: string;
  expenses: Expense[];
  budget: MonthlyBudget;
  currency: CurrencyCode;
}

export const DailyBurnChart: React.FC<DailyBurnChartProps> = ({
  month,
  expenses,
  budget,
  currency,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const chartData = useMemo(() => {
    const daysInMonth = getDaysInMonth(month);
    const currentMonth = getCurrentMonthKey();
    const today = new Date().getDate();
    const activeCutoffDay =
      month === currentMonth ? Math.min(today, daysInMonth) : month > currentMonth ? 0 : daysInMonth;

    const dailyTotals = new Array<number>(daysInMonth).fill(0);
    for (const exp of expenses) {
      if (!exp.date.startsWith(month)) continue;
      const day = Number(exp.date.slice(8, 10));
      if (day >= 1 && day <= daysInMonth) {
        dailyTotals[day - 1] += exp.amount;
      }
    }

    const points: Array<{
      day: number;
      daily: number;
      cumulative: number;
      pace: number;
      isFuture: boolean;
    }> = [];

    let running = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      running += dailyTotals[d - 1];
      const pace = budget.totalLimit > 0 ? (budget.totalLimit / daysInMonth) * d : 0;
      points.push({
        day: d,
        daily: dailyTotals[d - 1],
        cumulative: running,
        pace,
        isFuture: d > activeCutoffDay,
      });
    }

    const maxActual = Math.max(...points.map((p) => p.cumulative), 0);
    const yMax = Math.max(budget.totalLimit, maxActual, 100) * 1.1;

    return { points, daysInMonth, activeCutoffDay, yMax };
  }, [month, expenses, budget.totalLimit]);

  const width = 680;
  const height = 250;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (day: number) =>
    padLeft + ((day - 1) / Math.max(1, chartData.daysInMonth - 1)) * plotW;
  const getY = (val: number) =>
    padTop + plotH - Math.min(1, Math.max(0, val / chartData.yMax)) * plotH;

  const activePoints = chartData.points.filter((p) => !p.isFuture);
  const actualLinePath = activePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(p.day).toFixed(1)} ${getY(p.cumulative).toFixed(1)}`)
    .join(' ');

  const actualAreaPath =
    activePoints.length > 0
      ? `${actualLinePath} L ${getX(activePoints[activePoints.length - 1].day).toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${getX(activePoints[0].day).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const paceLinePath = chartData.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(p.day).toFixed(1)} ${getY(p.pace).toFixed(1)}`)
    .join(' ');

  const budgetY = getY(budget.totalLimit);
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => chartData.yMax * t);

  const activePoint =
    hoveredDay !== null
      ? chartData.points.find((p) => p.day === hoveredDay) ?? null
      : activePoints[activePoints.length - 1] ?? chartData.points[0] ?? null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Cumulative Spending Pace
        </h3>
        {activePoint && (
          <div className="text-right">
            <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {month}-{String(activePoint.day).padStart(2, '0')}
              {activePoint.daily > 0 ? ` · +${formatCurrency(activePoint.daily, currency)} day` : ''}
            </div>
            <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {formatCurrency(activePoint.cumulative, currency)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                / {formatCurrency(activePoint.pace, currency)} pace
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Cumulative daily spending chart"
          onMouseLeave={() => setHoveredDay(null)}
        >
          <defs>
            <linearGradient id="burnAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((val, idx) => {
            const y = getY(val);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
                >
                  {getCurrencySymbol(currency)}{Math.round(val).toLocaleString()}
                </text>
              </g>
            );
          })}

          {budget.totalLimit > 0 && (
            <g>
              <line
                x1={padLeft}
                y1={budgetY}
                x2={width - padRight}
                y2={budgetY}
                className="stroke-slate-400 dark:stroke-slate-600"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={width - padRight}
                y={budgetY - 5}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
              >
                Cap {formatCurrency(budget.totalLimit, currency, false)}
              </text>
            </g>
          )}

          {paceLinePath && (
            <path
              d={paceLinePath}
              fill="none"
              className="stroke-slate-400 dark:stroke-slate-600"
              strokeWidth="1.5"
              strokeDasharray="5 4"
            />
          )}

          {actualAreaPath && <path d={actualAreaPath} fill="url(#burnAreaGrad)" />}

          {actualLinePath && (
            <path
              d={actualLinePath}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {hoveredDay !== null && activePoint && (
            <g>
              <line
                x1={getX(activePoint.day)}
                y1={padTop}
                x2={getX(activePoint.day)}
                y2={padTop + plotH}
                className="stroke-slate-300 dark:stroke-slate-700"
                strokeWidth="1"
              />
              {!activePoint.isFuture && (
                <circle
                  cx={getX(activePoint.day)}
                  cy={getY(activePoint.cumulative)}
                  r="4.5"
                  fill="#0F766E"
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth="2"
                />
              )}
            </g>
          )}

          {chartData.points.map((pt) => {
            const colW = plotW / Math.max(1, chartData.daysInMonth);
            const xCenter = getX(pt.day);
            const showLabel =
              pt.day === 1 ||
              pt.day === 5 ||
              pt.day === 10 ||
              pt.day === 15 ||
              pt.day === 20 ||
              pt.day === 25 ||
              pt.day === chartData.daysInMonth;

            return (
              <g key={pt.day}>
                {showLabel && (
                  <text
                    x={xCenter}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] tabular-nums"
                  >
                    {pt.day}
                  </text>
                )}
                <rect
                  x={xCenter - colW / 2}
                  y={padTop}
                  width={colW}
                  height={plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredDay(pt.day)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-5">
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 bg-teal-700 dark:bg-teal-500 inline-block" />
            Actual Cumulative Spend
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 border-t border-dashed border-slate-400 dark:border-slate-600 inline-block" />
            Ideal Budget Pace
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
          {chartData.daysInMonth} days
        </span>
      </div>
    </div>
  );
};

interface CategoryShareRingProps {
  expenses: Expense[];
  categories: CategoryDef[];
  currency: CurrencyCode;
  onSelectCategory?: (categoryId: string) => void;
}

export const CategoryShareRing: React.FC<CategoryShareRingProps> = ({
  expenses,
  categories,
  currency,
  onSelectCategory,
}) => {
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);

  const breakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;
    for (const exp of expenses) {
      totals.set(exp.categoryId, (totals.get(exp.categoryId) ?? 0) + exp.amount);
      grandTotal += exp.amount;
    }

    const items = categories
      .map((cat) => {
        const amount = totals.get(cat.id) ?? 0;
        return {
          ...cat,
          amount,
          pct: grandTotal > 0 ? (amount / grandTotal) * 100 : 0,
        };
      })
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    return { items, grandTotal };
  }, [expenses, categories]);

  const size = 180;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const slices = breakdown.items.map((item) => {
    const fraction = breakdown.grandTotal > 0 ? item.amount / breakdown.grandTotal : 0;
    const dashLength = Math.max(0, fraction * circumference);
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...item,
      dashArray: `${dashLength} ${circumference}`,
      dashOffset,
    };
  });

  const activeSlice = hoveredCatId
    ? slices.find((s) => s.id === hoveredCatId) ?? null
    : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between h-full">
      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
        Spending by Category
      </h3>

      {breakdown.items.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          No expenses logged for this period yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-6 my-4">
          <div className="sm:col-span-5 flex justify-center">
            <div className="relative w-[180px] h-[180px]">
              <svg
                viewBox={`0 0 ${size} ${size}`}
                className="w-full h-full -rotate-90"
                role="img"
                aria-label="Category breakdown donut chart"
              >
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth={strokeWidth}
                />
                {slices.map((slice) => {
                  const isDimmed = hoveredCatId !== null && hoveredCatId !== slice.id;
                  return (
                    <circle
                      key={slice.id}
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={hoveredCatId === slice.id ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={slice.dashArray}
                      strokeDashoffset={slice.dashOffset}
                      className="transition-all duration-150 cursor-pointer"
                      style={{ opacity: isDimmed ? 0.35 : 1 }}
                      onMouseEnter={() => setHoveredCatId(slice.id)}
                      onMouseLeave={() => setHoveredCatId(null)}
                      onClick={() => onSelectCategory?.(slice.id)}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[115px]">
                  {activeSlice ? activeSlice.name : 'Total Spend'}
                </span>
                <span className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {formatCurrency(activeSlice ? activeSlice.amount : breakdown.grandTotal, currency, false)}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeSlice ? `${activeSlice.pct.toFixed(1)}%` : `${slices.length} categories`}
                </span>
              </div>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-2">
            {slices.slice(0, 6).map((slice) => (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setHoveredCatId(slice.id)}
                onMouseLeave={() => setHoveredCatId(null)}
                onClick={() => onSelectCategory?.(slice.id)}
                className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                    {slice.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
                  <span className="text-slate-900 dark:text-slate-100 font-medium">
                    {formatCurrency(slice.amount, currency)}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500 w-10 text-right">
                    {slice.pct.toFixed(0)}%
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono tabular-nums">{expenses.length} entries</span>
      </div>
    </div>
  );
};

interface CategoryBudgetBarsProps {
  categories: CategoryDef[];
  expenses: Expense[];
  budget: MonthlyBudget;
  currency: CurrencyCode;
  onSelectCategory?: (categoryId: string) => void;
  onManageBudgets: () => void;
}

export const CategoryBudgetBars: React.FC<CategoryBudgetBarsProps> = ({
  categories,
  expenses,
  budget,
  currency,
  onSelectCategory,
  onManageBudgets,
}) => {
  const rows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const exp of expenses) {
      totals.set(exp.categoryId, (totals.get(exp.categoryId) ?? 0) + exp.amount);
    }

    return categories
      .map((cat) => {
        const spent = totals.get(cat.id) ?? 0;
        const limit = budget.categoryLimits[cat.id] ?? 0;
        const pct = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;
        const remaining = limit - spent;
        return {
          ...cat,
          spent,
          limit,
          pct,
          remaining,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [categories, expenses, budget]);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Monthly Budget Tracking
        </h3>
        <button
          type="button"
          onClick={onManageBudgets}
          className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Adjust Budgets →
        </button>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((row) => {
          const isOver = row.limit > 0 && row.spent > row.limit;
          const isWarn = !isOver && row.limit > 0 && row.pct >= 80;

          const barColor = isOver
            ? '#DC2626'
            : isWarn
              ? '#D97706'
              : row.color;

          const statusText = isOver
            ? `Over by ${formatCurrency(Math.abs(row.remaining), currency)}`
            : isWarn
              ? `${row.pct.toFixed(0)}% used`
              : row.limit === 0
                ? 'No cap set'
                : `${formatCurrency(row.remaining, currency)} left`;

          const statusColorClass = isOver
            ? 'text-red-700 dark:text-red-400'
            : isWarn
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-slate-500 dark:text-slate-400';

          return (
            <button
              key={row.id}
              type="button"
              onClick={() => onSelectCategory?.(row.id)}
              className="w-full py-3 first:pt-0 last:pb-0 text-left group hover:bg-slate-50/70 dark:hover:bg-slate-800/60 -mx-2 px-2 rounded-md transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-4 mb-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200 group-hover:text-slate-950 dark:group-hover:text-white truncate">
                    {row.name}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
                  <span className={statusColorClass}>{statusText}</span>
                  <span className="text-slate-400 dark:text-slate-600">·</span>
                  <span className="text-slate-900 dark:text-slate-100 font-medium">
                    {formatCurrency(row.spent, currency)}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      {' '}
                      / {formatCurrency(row.limit, currency, false)}
                    </span>
                  </span>
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, row.pct)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
