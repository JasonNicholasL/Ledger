import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, Plus, Settings, X } from 'lucide-react';
import type {
  AppView,
  CategoryDef,
  CurrencyCode,
  Expense,
  MonthlyBudget,
  ThemePreference,
} from './types/finance';
import {
  clearAllLedgerData,
  getOrCreateMonthBudget,
  loadLedgerState,
  restoreSampleLedgerData,
  saveLedgerState,
} from './utils/storage';
import {
  convertCurrencyAmount,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthKey,
  shiftMonthKey,
} from './utils/format';
import { DEFAULT_CATEGORIES } from './data/seedData';
import { OverviewView } from './components/OverviewView';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { ReportsView } from './components/ReportsView';
import { ExpenseModal } from './components/ExpenseModal';
import { SettingsModal } from './components/SettingsModal';
import { CategoryManagerModal } from './components/CategoryManagerModal';

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'reports', label: 'Reports' },
];

export default function App() {
  const [ledger, setLedger] = useState(() => loadLedgerState());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<'manual' | 'receipt'>('manual');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  useEffect(() => {
    saveLedgerState(ledger);
  }, [ledger]);

  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        ledger.theme === 'dark' || (ledger.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();

    if (ledger.theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme();
    mediaQuery.addEventListener('change', onChange);
    return () => mediaQuery.removeEventListener('change', onChange);
  }, [ledger.theme]);

  const monthBudget = useMemo(
    () => getOrCreateMonthBudget(ledger.budgets, selectedMonth, ledger.categories),
    [ledger.budgets, selectedMonth, ledger.categories]
  );

  const monthExpenses = useMemo(
    () => ledger.expenses.filter((e) => e.date.startsWith(selectedMonth)),
    [ledger.expenses, selectedMonth]
  );

  const monthTotalSpent = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amount, 0),
    [monthExpenses]
  );

  const openModal = (tab: 'manual' | 'receipt', expenseToEdit: Expense | null = null) => {
    setModalInitialTab(tab);
    setEditingExpense(expenseToEdit);
    setModalOpen(true);
  };

  const handleSaveExpense = (
    expenseData: Omit<Expense, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    setLedger((prev) => {
      if (existingId) {
        return {
          ...prev,
          expenses: prev.expenses.map((exp) =>
            exp.id === existingId ? { ...exp, ...expenseData } : exp
          ),
        };
      }
      const newExpense: Expense = {
        ...expenseData,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        expenses: [newExpense, ...prev.expenses],
      };
    });

    const expenseMonth = expenseData.date.slice(0, 7);
    if (expenseMonth && /^\d{4}-\d{2}$/.test(expenseMonth)) {
      setSelectedMonth(expenseMonth);
    }
  };

  const handleDeleteExpense = (id: string) => {
    setLedger((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const handleQuickCategoryChange = (id: string, nextCategoryId: string) => {
    setLedger((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === id ? { ...e, categoryId: nextCategoryId } : e
      ),
    }));
  };

  const handleSaveBudget = (month: string, updated: MonthlyBudget) => {
    setLedger((prev) => ({
      ...prev,
      budgets: {
        ...prev.budgets,
        [month]: updated,
      },
    }));
  };

  const handleCopyPreviousBudget = (targetMonth: string, sourceMonth: string) => {
    const source = ledger.budgets[sourceMonth];
    if (!source) return;
    handleSaveBudget(targetMonth, {
      month: targetMonth,
      totalLimit: source.totalLimit,
      categoryLimits: { ...source.categoryLimits },
    });
  };

  const handleAddCategory = (name: string, color: string, defaultBudget: number) => {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = `${slug || 'cat'}-${Date.now().toString(36)}`;
    const newCat: CategoryDef = { id, name, color, defaultBudget };

    setLedger((prev) => {
      const nextBudgets = { ...prev.budgets };
      const existingMonthBudget =
        nextBudgets[selectedMonth] ??
        getOrCreateMonthBudget(prev.budgets, selectedMonth, prev.categories);

      const updatedCategoryLimits = {
        ...existingMonthBudget.categoryLimits,
        [id]: defaultBudget,
      };
      const updatedTotal = Object.values(updatedCategoryLimits).reduce(
        (sum, val) => sum + val,
        0
      );

      nextBudgets[selectedMonth] = {
        ...existingMonthBudget,
        totalLimit: updatedTotal,
        categoryLimits: updatedCategoryLimits,
      };

      return {
        ...prev,
        categories: [...prev.categories, newCat],
        budgets: nextBudgets,
      };
    });
  };

  const handleUpdateCategory = (
    id: string,
    updates: { name: string; color: string; defaultBudget: number }
  ) => {
    setLedger((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === id ? { ...cat, ...updates } : cat
      ),
    }));
  };

  const handleDeleteCategory = (id: string, reassignToId: string) => {
    setLedger((prev) => {
      if (prev.categories.length <= 1 || !reassignToId || reassignToId === id) {
        return prev;
      }
      if (!prev.categories.some((c) => c.id === reassignToId)) {
        return prev;
      }

      const nextCategories = prev.categories.filter((c) => c.id !== id);
      const nextExpenses = prev.expenses.map((exp) =>
        exp.categoryId === id ? { ...exp, categoryId: reassignToId } : exp
      );

      const nextBudgets: Record<string, MonthlyBudget> = {};
      for (const [monthKey, entry] of Object.entries(prev.budgets)) {
        const nextLimits = { ...entry.categoryLimits };
        delete nextLimits[id];
        const nextTotal = Object.values(nextLimits).reduce((sum, val) => sum + val, 0);
        nextBudgets[monthKey] = {
          ...entry,
          categoryLimits: nextLimits,
          totalLimit: Math.round(nextTotal * 100) / 100,
        };
      }

      return {
        ...prev,
        categories: nextCategories,
        expenses: nextExpenses,
        budgets: nextBudgets,
      };
    });

    if (categoryFilter === id) {
      setCategoryFilter('all');
    }
  };

  const handleReorderCategory = (id: string, direction: 'up' | 'down') => {
    setLedger((prev) => {
      const idx = prev.categories.findIndex((c) => c.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.categories.length) return prev;
      const next = [...prev.categories];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return {
        ...prev,
        categories: next,
      };
    });
  };

  const handleRestoreDefaultCategories = () => {
    setLedger((prev) => {
      const existingIds = new Set(prev.categories.map((c) => c.id));
      const allCleared =
        prev.expenses.length === 0 &&
        prev.categories.every((c) => c.defaultBudget === 0);
      const missing = DEFAULT_CATEGORIES.filter((d) => !existingIds.has(d.id)).map(
        (d) => (allCleared ? { ...d, defaultBudget: 0 } : d)
      );
      if (missing.length === 0) return prev;
      return {
        ...prev,
        categories: [...prev.categories, ...missing],
      };
    });
  };

  const handleNavigateToTransactions = (cid?: string) => {
    setCategoryFilter(cid ?? 'all');
    setActiveView('transactions');
  };

  const handleApplyCurrency = (nextCurrency: CurrencyCode, conversionRate?: number) => {
    setLedger((prev) => {
      if (nextCurrency === prev.currency) {
        return prev;
      }

      if (!conversionRate || !Number.isFinite(conversionRate) || conversionRate <= 0) {
        return {
          ...prev,
          currency: nextCurrency,
        };
      }

      const convertedExpenses = prev.expenses.map((exp) => ({
        ...exp,
        amount: convertCurrencyAmount(exp.amount, conversionRate, nextCurrency),
        lineItems: exp.lineItems?.map((item) => ({
          ...item,
          price: convertCurrencyAmount(item.price, conversionRate, nextCurrency),
        })),
      }));

      const convertedCategories = prev.categories.map((cat) => ({
        ...cat,
        defaultBudget: convertCurrencyAmount(
          cat.defaultBudget,
          conversionRate,
          nextCurrency
        ),
      }));

      const convertedBudgets: Record<string, MonthlyBudget> = {};
      for (const [monthKey, budgetEntry] of Object.entries(prev.budgets)) {
        const nextCategoryLimits: Record<string, number> = {};
        let sum = 0;
        for (const [catId, limit] of Object.entries(budgetEntry.categoryLimits)) {
          const converted = convertCurrencyAmount(limit, conversionRate, nextCurrency);
          nextCategoryLimits[catId] = converted;
          sum += converted;
        }
        const hasCatLimits = Object.keys(nextCategoryLimits).length > 0;
        convertedBudgets[monthKey] = {
          ...budgetEntry,
          categoryLimits: nextCategoryLimits,
          totalLimit: hasCatLimits
            ? sum
            : convertCurrencyAmount(budgetEntry.totalLimit, conversionRate, nextCurrency),
        };
      }

      return {
        ...prev,
        currency: nextCurrency,
        expenses: convertedExpenses,
        categories: convertedCategories,
        budgets: convertedBudgets,
      };
    });
  };

  const prevMonthKey = shiftMonthKey(selectedMonth, -1);
  const hasPreviousMonthBudget = Boolean(ledger.budgets[prevMonthKey]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('overview');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Ledger
          </a>

          {/* Zone 2: Clean Single-Line Text Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-teal-700 dark:border-teal-400 text-slate-950 dark:text-white font-semibold'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openModal('receipt')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Scan Receipt
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`block w-full text-left px-3 py-2 text-sm font-medium rounded-lg ${
                  activeView === item.id
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openModal('receipt');
              }}
              className="w-full mt-2 px-3 py-2 text-sm font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg text-center"
            >
              Scan Receipt
            </button>
          </div>
        )}
      </header>

      {/* Workspace Toolbar: Period Switcher, Month Status & Settings Gear */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100 min-w-[148px] text-center">
              {formatMonthLabel(selectedMonth)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {selectedMonth !== getCurrentMonthKey() && (
              <button
                type="button"
                onClick={() => setSelectedMonth(getCurrentMonthKey())}
                className="ml-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
              >
                Jump to Current Month
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              Spent:{' '}
              <strong className="text-slate-900 dark:text-slate-100 font-medium">
                {formatCurrency(monthTotalSpent, ledger.currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Budget:{' '}
              <strong className="text-slate-900 dark:text-slate-100 font-medium">
                {formatCurrency(monthBudget.totalLimit, ledger.currency, false)}
              </strong>
            </span>
            <button
              type="button"
              aria-label="Open settings"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 font-sans text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7">
        {activeView === 'overview' && (
          <OverviewView
            month={selectedMonth}
            expenses={monthExpenses}
            allExpenses={ledger.expenses}
            categories={ledger.categories}
            budget={monthBudget}
            currency={ledger.currency}
            onAddExpense={() => openModal('manual')}
            onScanReceipt={() => openModal('receipt')}
            onViewTransactions={handleNavigateToTransactions}
            onManageBudgets={() => setActiveView('budgets')}
          />
        )}

        {activeView === 'transactions' && (
          <TransactionsView
            month={selectedMonth}
            expenses={monthExpenses}
            categories={ledger.categories}
            currency={ledger.currency}
            initialCategoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            onAddExpense={() => openModal('manual')}
            onScanReceipt={() => openModal('receipt')}
            onEditExpense={(exp) => openModal('manual', exp)}
            onDeleteExpense={handleDeleteExpense}
            onQuickCategoryChange={handleQuickCategoryChange}
          />
        )}

        {activeView === 'budgets' && (
          <BudgetsView
            month={selectedMonth}
            categories={ledger.categories}
            expenses={monthExpenses}
            allExpenses={ledger.expenses}
            budget={monthBudget}
            currency={ledger.currency}
            hasPreviousMonthBudget={hasPreviousMonthBudget}
            onSaveBudget={handleSaveBudget}
            onCopyPreviousBudget={handleCopyPreviousBudget}
            onAddCategory={handleAddCategory}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenCategoryManager={() => setCategoryManagerOpen(true)}
          />
        )}

        {activeView === 'reports' && (
          <ReportsView
            month={selectedMonth}
            monthExpenses={monthExpenses}
            allExpenses={ledger.expenses}
            categories={ledger.categories}
            budget={monthBudget}
            currency={ledger.currency}
            onClearAllData={() =>
              setLedger(clearAllLedgerData(ledger.currency, ledger.theme))
            }
            onRestoreSampleData={() =>
              setLedger(restoreSampleLedgerData(ledger.currency, ledger.theme))
            }
          />
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Ledger · Personal Finance &amp; Budget Tracker</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('reports')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Export CSV Reports
            </button>
            <button
              type="button"
              onClick={() => openModal('receipt')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              Scan Receipt
            </button>
          </div>
        </div>
      </footer>

      <ExpenseModal
        isOpen={modalOpen}
        initialTab={modalInitialTab}
        editingExpense={editingExpense}
        categories={ledger.categories}
        currency={ledger.currency}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <SettingsModal
        isOpen={settingsOpen}
        currency={ledger.currency}
        theme={ledger.theme}
        categoriesCount={ledger.categories.length}
        onApplyCurrency={handleApplyCurrency}
        onThemeChange={(theme: ThemePreference) =>
          setLedger((prev) => ({ ...prev, theme }))
        }
        onOpenCategoryManager={() => setCategoryManagerOpen(true)}
        onClose={() => setSettingsOpen(false)}
      />

      <CategoryManagerModal
        isOpen={categoryManagerOpen}
        categories={ledger.categories}
        expenses={ledger.expenses}
        currency={ledger.currency}
        onAddCategory={handleAddCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onReorderCategory={handleReorderCategory}
        onRestoreDefaultCategories={handleRestoreDefaultCategories}
        onClose={() => setCategoryManagerOpen(false)}
      />
    </div>
  );
}
