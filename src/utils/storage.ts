import type {
  CategoryDef,
  CurrencyCode,
  Expense,
  MonthlyBudget,
  ThemePreference,
} from '../types/finance';
import { createSeedData, DEFAULT_CATEGORIES, buildDefaultBudget } from '../data/seedData';
import { SUPPORTED_CURRENCIES } from './format';

const STORAGE_KEYS = {
  INITIALIZED: 'clearledger_initialized_v1',
  EXPENSES: 'clearledger_expenses_v1',
  BUDGETS: 'clearledger_budgets_v1',
  CATEGORIES: 'clearledger_categories_v1',
  CURRENCY: 'clearledger_currency_v1',
  THEME: 'clearledger_theme_v1',
} as const;

export interface PersistedLedgerState {
  expenses: Expense[];
  budgets: Record<string, MonthlyBudget>;
  categories: CategoryDef[];
  currency: CurrencyCode;
  theme: ThemePreference;
}

function isValidCurrency(val: string | null): val is CurrencyCode {
  return Boolean(val && SUPPORTED_CURRENCIES.some((c) => c.code === val));
}

function isValidTheme(val: string | null): val is ThemePreference {
  return val === 'light' || val === 'dark' || val === 'system';
}

export function loadLedgerState(): PersistedLedgerState {
  try {
    const rawCurrency = localStorage.getItem(STORAGE_KEYS.CURRENCY);
    const currency: CurrencyCode = isValidCurrency(rawCurrency) ? rawCurrency : 'USD';
    const rawTheme = localStorage.getItem(STORAGE_KEYS.THEME);
    const theme: ThemePreference = isValidTheme(rawTheme) ? rawTheme : 'system';

    const initialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
    if (!initialized) {
      const seed = createSeedData();
      const initialState: PersistedLedgerState = { ...seed, currency, theme };
      saveLedgerState(initialState);
      localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      return initialState;
    }

    const rawExpenses = localStorage.getItem(STORAGE_KEYS.EXPENSES);
    const rawBudgets = localStorage.getItem(STORAGE_KEYS.BUDGETS);
    const rawCategories = localStorage.getItem(STORAGE_KEYS.CATEGORIES);

    const categories: CategoryDef[] = rawCategories
      ? JSON.parse(rawCategories)
      : DEFAULT_CATEGORIES;
    const expenses: Expense[] = rawExpenses ? JSON.parse(rawExpenses) : [];
    const budgets: Record<string, MonthlyBudget> = rawBudgets ? JSON.parse(rawBudgets) : {};

    return { categories, expenses, budgets, currency, theme };
  } catch {
    const seed = createSeedData();
    return { ...seed, currency: 'USD', theme: 'system' };
  }
}

export function saveLedgerState(state: PersistedLedgerState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(state.expenses));
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(state.budgets));
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(state.categories));
    localStorage.setItem(STORAGE_KEYS.CURRENCY, state.currency);
    localStorage.setItem(STORAGE_KEYS.THEME, state.theme);
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  } catch (err) {
    console.error('Failed to persist ledger to localStorage:', err);
  }
}

export function clearAllLedgerData(
  currency: CurrencyCode = 'USD',
  theme: ThemePreference = 'system'
): PersistedLedgerState {
  const zeroedCategories = DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    defaultBudget: 0,
  }));
  const emptyState: PersistedLedgerState = {
    categories: zeroedCategories,
    expenses: [],
    budgets: {},
    currency,
    theme,
  };
  saveLedgerState(emptyState);
  return emptyState;
}

export function restoreSampleLedgerData(
  currency: CurrencyCode = 'USD',
  theme: ThemePreference = 'system'
): PersistedLedgerState {
  const seed = createSeedData();
  const state: PersistedLedgerState = { ...seed, currency, theme };
  saveLedgerState(state);
  return state;
}

export function getOrCreateMonthBudget(
  budgets: Record<string, MonthlyBudget>,
  month: string,
  categories: CategoryDef[]
): MonthlyBudget {
  if (budgets[month]) {
    return budgets[month];
  }
  return buildDefaultBudget(month, categories);
}
