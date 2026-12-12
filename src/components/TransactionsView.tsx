import React, { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CategoryDef, CurrencyCode, Expense } from '../types/finance';
import { formatCurrency, formatMonthLabel, formatShortDate } from '../utils/format';
import { exportTransactionsCsv } from '../utils/csvExport';

interface TransactionsViewProps {
  month: string;
  expenses: Expense[];
  categories: CategoryDef[];
  currency: CurrencyCode;
  initialCategoryFilter: string;
  onCategoryFilterChange: (categoryId: string) => void;
  onAddExpense: () => void;
  onScanReceipt: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onQuickCategoryChange: (id: string, categoryId: string) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  month,
  expenses,
  categories,
  currency,
  initialCategoryFilter,
  onCategoryFilterChange,
  onAddExpense,
  onScanReceipt,
  onEditExpense,
  onDeleteExpense,
  onQuickCategoryChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'receipt' | 'manual'>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>(
    'date_desc'
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses
      .filter((exp) => {
        if (initialCategoryFilter !== 'all' && exp.categoryId !== initialCategoryFilter) {
          return false;
        }
        if (sourceFilter !== 'all' && exp.source !== sourceFilter) {
          return false;
        }
        if (q) {
          const catName = categoryMap.get(exp.categoryId)?.name.toLowerCase() ?? '';
          const matchMerchant = exp.merchant.toLowerCase().includes(q);
          const matchNotes = exp.notes.toLowerCase().includes(q);
          const matchCat = catName.includes(q);
          const matchItems = exp.lineItems?.some((li) => li.name.toLowerCase().includes(q));
          if (!matchMerchant && !matchNotes && !matchCat && !matchItems) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_desc') return b.date.localeCompare(a.date);
        if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
        if (sortBy === 'amount_desc') return b.amount - a.amount;
        return a.amount - b.amount;
      });
  }, [expenses, initialCategoryFilter, sourceFilter, searchQuery, sortBy, categoryMap]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, e) => sum + e.amount, 0),
    [filtered]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Transactions Ledger
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {formatMonthLabel(month)} · {filtered.length} matching entries ·{' '}
            <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 font-medium">
              {formatCurrency(filteredTotal, currency)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() =>
              exportTransactionsCsv(
                filtered,
                categories,
                `clearledger-transactions-${month}`,
                currency
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Filtered CSV
          </button>
          <button
            type="button"
            onClick={onScanReceipt}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            Scan Receipt
          </button>
          <button
            type="button"
            onClick={onAddExpense}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, item, or note..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={initialCategoryFilter}
            onChange={(e) => onCategoryFilterChange(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort transactions"
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'
              )
            }
            className="px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="date_desc">Newest First</option>
            <option value="date_asc">Oldest First</option>
            <option value="amount_desc">Highest Amount</option>
            <option value="amount_asc">Lowest Amount</option>
          </select>
        </div>

        {/* Segmented Source Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
          {(
            [
              { id: 'all', label: 'All Entries' },
              { id: 'receipt', label: 'Scanned' },
              { id: 'manual', label: 'Manual' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sourceFilter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Data Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              No transactions match your current filters
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Clear filters or log a new expense for {formatMonthLabel(month)}.
            </p>
            {(initialCategoryFilter !== 'all' || sourceFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  onCategoryFilterChange('all');
                  setSourceFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 px-3.5 py-2 text-xs font-medium text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 w-28">Date</th>
                  <th className="py-3 px-4">Merchant &amp; Notes</th>
                  <th className="py-3 px-4 w-48">Category</th>
                  <th className="py-3 px-4 w-36">Payment</th>
                  <th className="py-3 px-4 w-24">Source</th>
                  <th className="py-3 px-4 text-right w-32">Amount</th>
                  <th className="py-3 px-4 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filtered.map((exp) => {
                  const hasItems = Boolean(exp.lineItems && exp.lineItems.length > 0);
                  const isExpanded = expandedId === exp.id;
                  return (
                    <React.Fragment key={exp.id}>
                      <tr className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                          {formatShortDate(exp.date)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">{exp.merchant}</span>
                            {hasItems && (
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : exp.id)}
                                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
                              >
                                {exp.lineItems!.length} items
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                            )}
                          </div>
                          {exp.notes && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md mt-0.5">
                              {exp.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Category for ${exp.merchant}`}
                            value={exp.categoryId}
                            onChange={(e) => onQuickCategoryChange(exp.id, e.target.value)}
                            className="w-full max-w-[180px] text-xs font-medium text-slate-700 dark:text-slate-200 bg-transparent dark:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-teal-700 dark:focus:border-teal-500 rounded-md px-2 py-1 focus:outline-none cursor-pointer"
                          >
                            {categories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {exp.paymentMethod}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <span
                            className={
                              exp.source === 'receipt'
                                ? 'text-teal-700 dark:text-teal-400 font-medium'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {exp.source === 'receipt' ? 'Receipt' : 'Manual'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {formatCurrency(exp.amount, currency)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {confirmDeleteId === exp.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteExpense(exp.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Edit ${exp.merchant}`}
                                onClick={() => onEditExpense(exp)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${exp.merchant}`}
                                onClick={() => setConfirmDeleteId(exp.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                      {isExpanded && hasItems && (
                        <tr className="bg-slate-50/60 dark:bg-slate-800/40">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
                              Itemized Receipt Breakdown
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs">
                              {exp.lineItems!.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-2 py-1 border-b border-slate-200/60 dark:border-slate-700/60"
                                >
                                  <span className="text-slate-700 dark:text-slate-300 truncate">
                                    {item.quantity > 1 ? `${item.quantity}× ` : ''}
                                    {item.name}
                                  </span>
                                  <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                                    {formatCurrency(item.price, currency)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
