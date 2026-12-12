import type { CategoryDef, Expense, MonthlyBudget } from '../types/finance';
import { getCurrentMonthKey, getDaysInMonth, shiftMonthKey } from '../utils/format';

export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: 'housing', name: 'Housing & Utilities', color: '#0F766E', defaultBudget: 1650 },
  { id: 'groceries', name: 'Groceries', color: '#0284C7', defaultBudget: 520 },
  { id: 'dining', name: 'Dining & Coffee', color: '#D97706', defaultBudget: 280 },
  { id: 'transport', name: 'Transportation', color: '#4F46E5', defaultBudget: 220 },
  { id: 'shopping', name: 'Shopping & Home', color: '#7C3AED', defaultBudget: 260 },
  { id: 'health', name: 'Health & Wellness', color: '#16A34A', defaultBudget: 160 },
  { id: 'entertainment', name: 'Entertainment', color: '#DB2777', defaultBudget: 140 },
  { id: 'subscriptions', name: 'Subscriptions', color: '#475569', defaultBudget: 90 },
];

export const PAYMENT_METHODS = [
  'Credit Card',
  'Debit Card',
  'Apple Pay',
  'Bank Transfer',
  'Cash',
] as const;

export function buildDefaultBudget(month: string, categories: CategoryDef[]): MonthlyBudget {
  const categoryLimits: Record<string, number> = {};
  let totalLimit = 0;
  for (const cat of categories) {
    categoryLimits[cat.id] = cat.defaultBudget;
    totalLimit += cat.defaultBudget;
  }
  return { month, totalLimit, categoryLimits };
}

function clampDay(monthKey: string, desiredDay: number, maxDay?: number): string {
  const dim = getDaysInMonth(monthKey);
  const cap = maxDay ? Math.min(dim, maxDay) : dim;
  const day = Math.max(1, Math.min(desiredDay, cap));
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}

export function createSeedData(): {
  categories: CategoryDef[];
  expenses: Expense[];
  budgets: Record<string, MonthlyBudget>;
} {
  const currentMonth = getCurrentMonthKey();
  const prevMonth = shiftMonthKey(currentMonth, -1);
  const todayDay = new Date().getDate();
  const categories = DEFAULT_CATEGORIES;

  const currentBudget = buildDefaultBudget(currentMonth, categories);
  const prevBudget = buildDefaultBudget(prevMonth, categories);

  const rawCurrentEntries: Array<Omit<Expense, 'id' | 'createdAt' | 'date'> & { day: number }> = [
    {
      day: 1,
      merchant: 'Oakridge Properties',
      amount: 1480.0,
      categoryId: 'housing',
      paymentMethod: 'Bank Transfer',
      notes: 'Monthly apartment rent',
      source: 'manual',
    },
    {
      day: 2,
      merchant: 'Trader Joe’s',
      amount: 94.35,
      categoryId: 'groceries',
      paymentMethod: 'Credit Card',
      notes: 'Weekly produce, dairy, and pantry staples',
      source: 'receipt',
      lineItems: [
        { name: 'Organic Honeycrisp Apples', quantity: 1, price: 6.49 },
        { name: 'Pasture-Raised Eggs', quantity: 2, price: 9.98 },
        { name: 'Sourdough Boule', quantity: 1, price: 4.99 },
        { name: 'Wild Salmon Fillets', quantity: 1, price: 18.49 },
        { name: 'Olive Oil & Pantry Goods', quantity: 1, price: 54.4 },
      ],
    },
    {
      day: 3,
      merchant: 'Sightglass Coffee',
      amount: 12.8,
      categoryId: 'dining',
      paymentMethod: 'Apple Pay',
      notes: 'Oat latte and almond croissant',
      source: 'receipt',
      lineItems: [
        { name: 'Double Oat Latte', quantity: 1, price: 6.5 },
        { name: 'Almond Croissant', quantity: 1, price: 6.3 },
      ],
    },
    {
      day: 4,
      merchant: 'Pacific Gas & Electric',
      amount: 118.4,
      categoryId: 'housing',
      paymentMethod: 'Bank Transfer',
      notes: 'Monthly electric and gas utility bill',
      source: 'manual',
    },
    {
      day: 5,
      merchant: 'Metro Transit Pass',
      amount: 81.0,
      categoryId: 'transport',
      paymentMethod: 'Debit Card',
      notes: 'Monthly commuter rail reload',
      source: 'manual',
    },
    {
      day: 6,
      merchant: 'Equinox / City Fitness',
      amount: 89.0,
      categoryId: 'health',
      paymentMethod: 'Credit Card',
      notes: 'Monthly gym membership',
      source: 'manual',
    },
    {
      day: 7,
      merchant: 'Whole Foods Market',
      amount: 136.72,
      categoryId: 'groceries',
      paymentMethod: 'Credit Card',
      notes: 'Weekend grocery run',
      source: 'receipt',
      lineItems: [
        { name: 'Grass-Fed Ground Beef', quantity: 2, price: 19.98 },
        { name: 'Baby Spinach & Kale', quantity: 2, price: 8.5 },
        { name: 'Sparkling Water 12-Pack', quantity: 1, price: 11.49 },
        { name: 'Fresh Berries & Produce', quantity: 1, price: 96.75 },
      ],
    },
    {
      day: 8,
      merchant: 'Spotify & Cloud Storage',
      amount: 24.98,
      categoryId: 'subscriptions',
      paymentMethod: 'Credit Card',
      notes: 'Streaming audio + 2TB cloud backup',
      source: 'manual',
    },
    {
      day: 9,
      merchant: 'Nopa Bistro',
      amount: 86.4,
      categoryId: 'dining',
      paymentMethod: 'Credit Card',
      notes: 'Dinner with friends',
      source: 'receipt',
      lineItems: [
        { name: 'Wood-Fired Pork Chop', quantity: 1, price: 38.0 },
        { name: 'Little Gem Salad', quantity: 1, price: 16.0 },
        { name: 'House Lemonade & Tax/Tip', quantity: 1, price: 32.4 },
      ],
    },
    {
      day: 10,
      merchant: 'Chevron Station',
      amount: 54.18,
      categoryId: 'transport',
      paymentMethod: 'Credit Card',
      notes: 'Fuel refill',
      source: 'receipt',
    },
    {
      day: 11,
      merchant: 'Uniqlo',
      amount: 114.6,
      categoryId: 'shopping',
      paymentMethod: 'Apple Pay',
      notes: 'Merino knit sweater and socks',
      source: 'receipt',
    },
    {
      day: 12,
      merchant: 'Alamo Drafthouse',
      amount: 46.5,
      categoryId: 'entertainment',
      paymentMethod: 'Credit Card',
      notes: 'Two weekend movie tickets + popcorn',
      source: 'manual',
    },
    {
      day: 14,
      merchant: 'Trader Joe’s',
      amount: 108.15,
      categoryId: 'groceries',
      paymentMethod: 'Credit Card',
      notes: 'Mid-month groceries',
      source: 'receipt',
    },
    {
      day: 16,
      merchant: 'CVS Pharmacy',
      amount: 38.9,
      categoryId: 'health',
      paymentMethod: 'Debit Card',
      notes: 'Vitamins and cold relief',
      source: 'receipt',
    },
    {
      day: 18,
      merchant: 'Blue Bottle Coffee',
      amount: 18.25,
      categoryId: 'dining',
      paymentMethod: 'Apple Pay',
      notes: 'Bag of single-origin beans',
      source: 'manual',
    },
    {
      day: 20,
      merchant: 'Sweetgreen',
      amount: 19.85,
      categoryId: 'dining',
      paymentMethod: 'Apple Pay',
      notes: 'Harvest bowl lunch',
      source: 'receipt',
    },
  ];

  const currentExpenses: Expense[] = rawCurrentEntries.map((item, idx) => {
    const effectiveDay = Math.min(item.day, Math.max(1, todayDay));
    return {
      id: `seed-curr-${idx + 1}`,
      merchant: item.merchant,
      amount: item.amount,
      date: clampDay(currentMonth, effectiveDay, todayDay),
      categoryId: item.categoryId,
      paymentMethod: item.paymentMethod,
      notes: item.notes,
      source: item.source,
      lineItems: item.lineItems,
      createdAt: new Date().toISOString(),
    };
  });

  const rawPrevEntries: Array<Omit<Expense, 'id' | 'createdAt' | 'date'> & { day: number }> = [
    {
      day: 1,
      merchant: 'Oakridge Properties',
      amount: 1480.0,
      categoryId: 'housing',
      paymentMethod: 'Bank Transfer',
      notes: 'Monthly apartment rent',
      source: 'manual',
    },
    {
      day: 4,
      merchant: 'Pacific Gas & Electric',
      amount: 129.1,
      categoryId: 'housing',
      paymentMethod: 'Bank Transfer',
      notes: 'Electric and gas utility bill',
      source: 'manual',
    },
    {
      day: 6,
      merchant: 'Whole Foods Market',
      amount: 162.45,
      categoryId: 'groceries',
      paymentMethod: 'Credit Card',
      notes: 'Weekly groceries',
      source: 'receipt',
    },
    {
      day: 9,
      merchant: 'Metro Transit Pass',
      amount: 81.0,
      categoryId: 'transport',
      paymentMethod: 'Debit Card',
      notes: 'Monthly commuter pass',
      source: 'manual',
    },
    {
      day: 13,
      merchant: 'Tartine Bakery',
      amount: 34.6,
      categoryId: 'dining',
      paymentMethod: 'Apple Pay',
      notes: 'Weekend brunch & pastries',
      source: 'receipt',
    },
    {
      day: 17,
      merchant: 'Trader Joe’s',
      amount: 145.2,
      categoryId: 'groceries',
      paymentMethod: 'Credit Card',
      notes: 'Groceries & frozen meals',
      source: 'manual',
    },
    {
      day: 21,
      merchant: 'Muji',
      amount: 72.3,
      categoryId: 'shopping',
      paymentMethod: 'Credit Card',
      notes: 'Desk organizers and stationery',
      source: 'receipt',
    },
    {
      day: 24,
      merchant: 'Equinox / City Fitness',
      amount: 89.0,
      categoryId: 'health',
      paymentMethod: 'Credit Card',
      notes: 'Monthly gym membership',
      source: 'manual',
    },
    {
      day: 27,
      merchant: 'Spotify & Cloud Storage',
      amount: 24.98,
      categoryId: 'subscriptions',
      paymentMethod: 'Credit Card',
      notes: 'Monthly subscriptions',
      source: 'manual',
    },
  ];

  const prevExpenses: Expense[] = rawPrevEntries.map((item, idx) => ({
    id: `seed-prev-${idx + 1}`,
    merchant: item.merchant,
    amount: item.amount,
    date: clampDay(prevMonth, item.day),
    categoryId: item.categoryId,
    paymentMethod: item.paymentMethod,
    notes: item.notes,
    source: item.source,
    createdAt: new Date().toISOString(),
  }));

  return {
    categories,
    expenses: [...currentExpenses, ...prevExpenses],
    budgets: {
      [currentMonth]: currentBudget,
      [prevMonth]: prevBudget,
    },
  };
}
