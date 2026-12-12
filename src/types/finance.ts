export interface LineItem {
  name: string;
  quantity: number;
  price: number;
}

export interface CategoryDef {
  id: string;
  name: string;
  color: string;
  defaultBudget: number;
}

export interface Expense {
  id: string;
  merchant: string;
  amount: number;
  date: string; // YYYY-MM-DD
  categoryId: string;
  paymentMethod: string;
  notes: string;
  source: 'manual' | 'receipt';
  lineItems?: LineItem[];
  createdAt: string;
}

export interface MonthlyBudget {
  month: string; // YYYY-MM
  totalLimit: number;
  categoryLimits: Record<string, number>;
}

export interface ScannedReceiptResult {
  isReceipt: boolean;
  merchant: string;
  amount: number;
  date: string;
  category: string;
  paymentMethod: string;
  notes: string;
  lineItems: LineItem[];
}

export type AppView = 'overview' | 'transactions' | 'budgets' | 'reports';

export type PaymentMethod =
  | 'Credit Card'
  | 'Debit Card'
  | 'Apple Pay'
  | 'Bank Transfer'
  | 'Cash';

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'CAD'
  | 'AUD'
  | 'CHF'
  | 'SGD'
  | 'INR'
  | 'IDR'
  | 'KRW';

export type ThemePreference = 'light' | 'dark' | 'system';
