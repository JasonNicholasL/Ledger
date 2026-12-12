import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Pencil, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { CategoryDef, CurrencyCode, Expense, MonthlyBudget } from '../types/finance';
import {
  formatCurrency,
  formatMonthLabel,
  getCurrencySymbol,
  shiftMonthKey,
} from '../utils/format';
import { CATEGORY_SWATCH_COLORS } from './CategoryManagerModal';

interface BudgetsViewProps {
  month: string;
  categories: CategoryDef[];
  expenses: Expense[];
  allExpenses: Expense[];
  budget: MonthlyBudget;
  currency: CurrencyCode;
  hasPreviousMonthBudget: boolean;
  onSaveBudget: (month: string, updated: MonthlyBudget) => void;
  onCopyPreviousBudget: (targetMonth: string, sourceMonth: string) => void;
  onAddCategory: (name: string, color: string, defaultBudget: number) => void;
  onUpdateCategory: (
    id: string,
    updates: { name: string; color: string; defaultBudget: number }
  ) => void;
  onDeleteCategory: (id: string, reassignToId: string) => void;
  onOpenCategoryManager: () => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  month,
  categories,
  expenses,
  allExpenses,
  budget,
  currency,
  hasPreviousMonthBudget,
  onSaveBudget,
  onCopyPreviousBudget,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onOpenCategoryManager,
}) => {
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({});
  const [savedBanner, setSavedBanner] = useState(false);

  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatBudget, setNewCatBudget] = useState('150');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_SWATCH_COLORS[0]);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState(CATEGORY_SWATCH_COLORS[0]);

  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);
  const [reassignToId, setReassignToId] = useState<string>('');

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const cat of categories) {
      initial[cat.id] = String(budget.categoryLimits[cat.id] ?? cat.defaultBudget ?? 0);
    }
    setDraftLimits(initial);
  }, [month, budget, categories]);

  const actualByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      map.set(exp.categoryId, (map.get(exp.categoryId) ?? 0) + exp.amount);
    }
    return map;
  }, [expenses]);

  const totalCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of allExpenses) {
      map.set(exp.categoryId, (map.get(exp.categoryId) ?? 0) + 1);
    }
    return map;
  }, [allExpenses]);

  const draftTotal = useMemo(() => {
    return categories.reduce((sum, cat) => {
      const val = parseFloat(draftLimits[cat.id] ?? '0');
      return sum + (Number.isFinite(val) && val > 0 ? val : 0);
    }, 0);
  }, [categories, draftLimits]);

  const totalActual = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const categoryLimits: Record<string, number> = {};
    let totalLimit = 0;
    for (const cat of categories) {
      const parsed = Math.max(0, parseFloat(draftLimits[cat.id] ?? '0') || 0);
      categoryLimits[cat.id] = Math.round(parsed * 100) / 100;
      totalLimit += categoryLimits[cat.id];
    }
    onSaveBudget(month, {
      month,
      totalLimit: Math.round(totalLimit * 100) / 100,
      categoryLimits,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const amt = Math.max(0, parseFloat(newCatBudget) || 0);
    onAddCategory(trimmed, newCatColor, amt);
    setNewCatName('');
    setNewCatBudget('150');
    setShowNewCat(false);
  };

  const beginRowEdit = (cat: CategoryDef) => {
    setDeletingCatId(null);
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatColor(cat.color);
  };

  const commitRowEdit = (cat: CategoryDef) => {
    const trimmed = editCatName.trim();
    if (!trimmed) return;
    onUpdateCategory(cat.id, {
      name: trimmed,
      color: editCatColor,
      defaultBudget: cat.defaultBudget,
    });
    setEditingCatId(null);
  };

  const beginRowDelete = (cat: CategoryDef) => {
    if (categories.length <= 1) return;
    setEditingCatId(null);
    setDeletingCatId(cat.id);
    const fallback = categories.find((c) => c.id !== cat.id)?.id ?? '';
    setReassignToId(fallback);
  };

  const commitRowDelete = () => {
    if (!deletingCatId || !reassignToId || reassignToId === deletingCatId) return;
    onDeleteCategory(deletingCatId, reassignToId);
    setDeletingCatId(null);
    setReassignToId('');
  };

  const prevMonth = shiftMonthKey(month, -1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Monthly Budget Planner
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasPreviousMonthBudget && (
            <button
              type="button"
              onClick={() => onCopyPreviousBudget(month, prevMonth)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy {formatMonthLabel(prevMonth)}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCategoryManager}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Manage Categories
          </button>
          <button
            type="button"
            onClick={() => setShowNewCat((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Category
          </button>
        </div>
      </div>

      {/* Add Custom Category Form */}
      {showNewCat && (
        <form
          onSubmit={handleCreateCategory}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-end gap-4"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Category Name
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g., Travel & Flights"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
          <div className="w-44">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Monthly Limit ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="10"
              required
              value={newCatBudget}
              onChange={(e) => setNewCatBudget(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Color Marker
            </label>
            <div className="flex items-center gap-1.5 py-1.5">
              {CATEGORY_SWATCH_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Select color ${color}`}
                  onClick={() => setNewCatColor(color)}
                  className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                    newCatColor === color
                      ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-105'
                      : ''
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="w-6 h-6 p-0 border-0 rounded-md cursor-pointer bg-transparent"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 cursor-pointer"
            >
              Add Category
            </button>
            <button
              type="button"
              onClick={() => setShowNewCat(false)}
              className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Planned Monthly Cap</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatCurrency(draftTotal, currency)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Actual Month-to-Date</div>
          <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
            {formatCurrency(totalActual, currency)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
            {draftTotal > 0 ? `${((totalActual / draftTotal) * 100).toFixed(1)}% allocated spent` : 'No budget cap set'}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Projected Remaining</div>
          <div
            className={`font-mono text-2xl font-semibold tabular-nums mt-1 ${
              draftTotal - totalActual < 0
                ? 'text-red-700 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatCurrency(draftTotal - totalActual, currency)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {draftTotal - totalActual < 0 ? 'Exceeds planned budget' : 'Within monthly target'}
          </div>
        </div>
      </div>

      {/* Category Limits Form */}
      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Category</th>
                <th className="py-3 px-5 text-right">Actual Spend</th>
                <th className="py-3 px-5 w-48">Monthly Limit ({currency})</th>
                <th className="py-3 px-5 text-right">Remaining</th>
                <th className="py-3 px-5 w-48">Utilization</th>
                <th className="py-3 px-4 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {categories.map((cat) => {
                const actual = actualByCategory.get(cat.id) ?? 0;
                const totalEntries = totalCountByCategory.get(cat.id) ?? 0;
                const limitNum = Math.max(0, parseFloat(draftLimits[cat.id] ?? '0') || 0);
                const remaining = limitNum - actual;
                const pct = limitNum > 0 ? (actual / limitNum) * 100 : actual > 0 ? 100 : 0;
                const isOver = limitNum > 0 && actual > limitNum;
                const isWarn = !isOver && limitNum > 0 && pct >= 80;
                const isEditingRow = editingCatId === cat.id;
                const isDeletingRow = deletingCatId === cat.id;
                const isOnlyCategory = categories.length <= 1;

                return (
                  <React.Fragment key={cat.id}>
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                      <td className="py-3.5 px-5">
                        {isEditingRow ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="color"
                              aria-label="Category color"
                              value={editCatColor}
                              onChange={(e) => setEditCatColor(e.target.value)}
                              className="w-6 h-6 p-0 border-0 rounded-md cursor-pointer bg-transparent shrink-0"
                            />
                            <input
                              type="text"
                              maxLength={40}
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitRowEdit(cat);
                                } else if (e.key === 'Escape') {
                                  setEditingCatId(null);
                                }
                              }}
                              aria-label={`Edit name for ${cat.name}`}
                              className="px-2.5 py-1 text-sm bg-slate-50 dark:bg-slate-800 border border-teal-600 dark:border-teal-500 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none min-w-[140px]"
                            />
                            <button
                              type="button"
                              aria-label="Save category edit"
                              onClick={() => commitRowEdit(cat)}
                              className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel category edit"
                              onClick={() => setEditingCatId(null)}
                              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="font-medium text-slate-900 dark:text-slate-100">{cat.name}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatCurrency(actual, currency)}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-mono text-xs">
                            {getCurrencySymbol(currency)}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="5"
                            aria-label={`Budget limit for ${cat.name}`}
                            value={draftLimits[cat.id] ?? ''}
                            onChange={(e) =>
                              setDraftLimits((prev) => ({ ...prev, [cat.id]: e.target.value }))
                            }
                            className="w-full pl-9 pr-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
                          />
                        </div>
                      </td>
                      <td
                        className={`py-3.5 px-5 text-right font-mono tabular-nums text-xs font-medium ${
                          isOver
                            ? 'text-red-700 dark:text-red-400'
                            : isWarn
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isOver
                          ? `-${formatCurrency(Math.abs(remaining), currency)}`
                          : formatCurrency(remaining, currency)}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                backgroundColor: isOver
                                  ? '#DC2626'
                                  : isWarn
                                    ? '#D97706'
                                    : cat.color,
                              }}
                            />
                          </div>
                          <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums w-11 text-right">
                            {pct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Edit ${cat.name}`}
                            onClick={() => beginRowEdit(cat)}
                            className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isOnlyCategory}
                            title={
                              isOnlyCategory
                                ? 'At least one category is required'
                                : `Remove ${cat.name}`
                            }
                            aria-label={`Remove ${cat.name}`}
                            onClick={() => beginRowDelete(cat)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isDeletingRow && (
                      <tr className="bg-red-50/70 dark:bg-red-950/30">
                        <td colSpan={6} className="px-5 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <span className="font-semibold text-red-800 dark:text-red-300">
                                Remove &ldquo;{cat.name}&rdquo;?
                              </span>
                              {totalEntries > 0 && (
                                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                                  <span>
                                    Move {totalEntries}{' '}
                                    {totalEntries === 1 ? 'transaction' : 'transactions'} to:
                                  </span>
                                  <select
                                    value={reassignToId}
                                    onChange={(e) => setReassignToId(e.target.value)}
                                    className="px-2.5 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                                  >
                                    {categories
                                      .filter((c) => c.id !== cat.id)
                                      .map((other) => (
                                        <option key={other.id} value={other.id}>
                                          {other.name}
                                        </option>
                                      ))}
                                  </select>
                                </label>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDeletingCatId(null)}
                                className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={commitRowDelete}
                                className="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 cursor-pointer"
                              >
                                Confirm Remove
                              </button>
                            </div>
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

        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          {savedBanner && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Budgets saved
            </span>
          )}
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
          >
            Save Monthly Budgets
          </button>
        </div>
      </form>
    </div>
  );
};
