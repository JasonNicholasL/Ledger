import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryDef, CurrencyCode, Expense } from '../types/finance';
import { DEFAULT_CATEGORIES } from '../data/seedData';
import { formatCurrency } from '../utils/format';

export const CATEGORY_SWATCH_COLORS = [
  '#0F766E',
  '#0284C7',
  '#D97706',
  '#4F46E5',
  '#7C3AED',
  '#16A34A',
  '#DB2777',
  '#DC2626',
  '#475569',
];

interface CategoryManagerModalProps {
  isOpen: boolean;
  categories: CategoryDef[];
  expenses: Expense[];
  currency: CurrencyCode;
  onAddCategory: (name: string, color: string, defaultBudget: number) => void;
  onUpdateCategory: (
    id: string,
    updates: { name: string; color: string; defaultBudget: number }
  ) => void;
  onDeleteCategory: (id: string, reassignToId: string) => void;
  onReorderCategory: (id: string, direction: 'up' | 'down') => void;
  onRestoreDefaultCategories: () => void;
  onClose: () => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  categories,
  expenses,
  currency,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onReorderCategory,
  onRestoreDefaultCategories,
  onClose,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(CATEGORY_SWATCH_COLORS[0]);
  const [editBudget, setEditBudget] = useState('0');

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reassignToId, setReassignToId] = useState<string>('');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_SWATCH_COLORS[0]);
  const [newBudget, setNewBudget] = useState('150');

  const expenseCountsByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      map.set(exp.categoryId, (map.get(exp.categoryId) ?? 0) + 1);
    }
    return map;
  }, [expenses]);

  const missingDefaultsCount = useMemo(() => {
    const existingIds = new Set(categories.map((c) => c.id));
    return DEFAULT_CATEGORIES.filter((d) => !existingIds.has(d.id)).length;
  }, [categories]);

  if (!isOpen) return null;

  const startEdit = (cat: CategoryDef) => {
    setDeletingId(null);
    setShowAddForm(false);
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditColor(cat.color);
    setEditBudget(String(cat.defaultBudget));
  };

  const submitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    const parsedBudget = Math.max(0, parseFloat(editBudget) || 0);
    onUpdateCategory(editingId, {
      name: trimmed,
      color: editColor,
      defaultBudget: parsedBudget,
    });
    setEditingId(null);
  };

  const startDelete = (cat: CategoryDef) => {
    if (categories.length <= 1) return;
    setEditingId(null);
    setShowAddForm(false);
    setDeletingId(cat.id);
    const fallback = categories.find((c) => c.id !== cat.id)?.id ?? '';
    setReassignToId(fallback);
  };

  const confirmDelete = () => {
    if (!deletingId || !reassignToId || reassignToId === deletingId) return;
    onDeleteCategory(deletingId, reassignToId);
    setDeletingId(null);
    setReassignToId('');
  };

  const submitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const parsedBudget = Math.max(0, parseFloat(newBudget) || 0);
    onAddCategory(trimmed, newColor, parsedBudget);
    setNewName('');
    setNewBudget('150');
    setShowAddForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage Categories"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Manage Categories
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {categories.length} {categories.length === 1 ? 'category' : 'categories'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {missingDefaultsCount > 0 && (
              <button
                type="button"
                onClick={onRestoreDefaultCategories}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Defaults ({missingDefaultsCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDeletingId(null);
                setShowAddForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Category
            </button>
            <button
              type="button"
              aria-label="Close category manager"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {showAddForm && (
            <form
              onSubmit={submitNew}
              className="p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/40 dark:bg-teal-950/20 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Add New Category
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Travel & Flights"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Default Monthly Limit ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={newBudget}
                    onChange={(e) => setNewBudget(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {CATEGORY_SWATCH_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Select color ${color}`}
                      onClick={() => setNewColor(color)}
                      className={`w-6 h-6 rounded-md transition-transform cursor-pointer ${
                        newColor === color
                          ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-105'
                          : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom category color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="w-6 h-6 p-0 border-0 rounded-md cursor-pointer bg-transparent"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 cursor-pointer"
                  >
                    Add Category
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {categories.map((cat, idx) => {
              const count = expenseCountsByCategory.get(cat.id) ?? 0;
              const isEditing = editingId === cat.id;
              const isDeleting = deletingId === cat.id;
              const isOnlyCategory = categories.length <= 1;

              return (
                <div key={cat.id} className="p-3.5 bg-white dark:bg-slate-900">
                  {isEditing ? (
                    <form onSubmit={submitEdit} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Name
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={40}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Default Budget ({currency})
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={editBudget}
                            onChange={(e) => setEditBudget(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5">
                          {CATEGORY_SWATCH_COLORS.map((color) => (
                            <button
                              key={color}
                              type="button"
                              aria-label={`Select color ${color}`}
                              onClick={() => setEditColor(color)}
                              className={`w-5 h-5 rounded-md transition-transform cursor-pointer ${
                                editColor.toLowerCase() === color.toLowerCase()
                                  ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-105'
                                  : ''
                              }`}
                              style={{ backgroundColor: color }}
                            />
                          ))}
                          <input
                            type="color"
                            aria-label="Custom category color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="w-5 h-5 p-0 border-0 rounded-md cursor-pointer bg-transparent"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Save
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : isDeleting ? (
                    <div className="p-3 rounded-lg bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-red-800 dark:text-red-300">
                          Remove &ldquo;{cat.name}&rdquo;?
                        </span>
                        <span className="text-[11px] font-mono text-red-700 dark:text-red-400">
                          {count} {count === 1 ? 'transaction' : 'transactions'}
                        </span>
                      </div>
                      {count > 0 && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Move existing transactions to:
                          </label>
                          <select
                            value={reassignToId}
                            onChange={(e) => setReassignToId(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                          >
                            {categories
                              .filter((c) => c.id !== cat.id)
                              .map((other) => (
                                <option key={other.id} value={other.id}>
                                  {other.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={confirmDelete}
                          className="px-3 py-1 text-xs font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
                        >
                          Confirm Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {cat.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            Default {formatCurrency(cat.defaultBudget, currency, false)} · {count}{' '}
                            {count === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move ${cat.name} up`}
                          onClick={() => onReorderCategory(cat.id, 'up')}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === categories.length - 1}
                          aria-label={`Move ${cat.name} down`}
                          onClick={() => onReorderCategory(cat.id, 'down')}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => startEdit(cat)}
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
                          onClick={() => startDelete(cat)}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
