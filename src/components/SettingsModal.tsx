import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Monitor, Moon, RefreshCw, SlidersHorizontal, Sun, Tag, X } from 'lucide-react';
import type { CurrencyCode, ThemePreference } from '../types/finance';
import {
  convertCurrencyAmount,
  formatCurrency,
  SUPPORTED_CURRENCIES,
} from '../utils/format';

type CurrencyChangeMode = 'symbol-only' | 'convert';

interface ExchangeRatePayload {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  source: 'live' | 'fallback';
}

interface SettingsModalProps {
  isOpen: boolean;
  currency: CurrencyCode;
  theme: ThemePreference;
  categoriesCount: number;
  onApplyCurrency: (nextCurrency: CurrencyCode, conversionRate?: number) => void;
  onThemeChange: (theme: ThemePreference) => void;
  onOpenCategoryManager: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{
  id: ThemePreference;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System (PC)', Icon: Monitor },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  currency,
  theme,
  categoriesCount,
  onApplyCurrency,
  onThemeChange,
  onOpenCategoryManager,
  onClose,
}) => {
  const [pendingCurrency, setPendingCurrency] = useState<CurrencyCode>(currency);
  const [mode, setMode] = useState<CurrencyChangeMode>('convert');
  const [rateInput, setRateInput] = useState<string>('');
  const [rateMeta, setRateMeta] = useState<{ updatedAt: string; source: 'live' | 'fallback' } | null>(null);
  const [isLoadingRate, setIsLoadingRate] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);
  const [cachedPayload, setCachedPayload] = useState<ExchangeRatePayload | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPendingCurrency(currency);
      setMode('convert');
      setRateInput('');
      setRateError(null);
    }
  }, [isOpen, currency]);

  const fetchRateForTarget = async (
    base: CurrencyCode,
    target: CurrencyCode,
    forceRefresh = false
  ) => {
    if (base === target) return;

    if (!forceRefresh && cachedPayload && cachedPayload.base === base) {
      const existingRate = cachedPayload.rates[target];
      if (typeof existingRate === 'number' && existingRate > 0) {
        setRateInput(String(existingRate));
        setRateMeta({ updatedAt: cachedPayload.updatedAt, source: cachedPayload.source });
        setRateError(null);
        return;
      }
    }

    setIsLoadingRate(true);
    setRateError(null);
    try {
      const query = forceRefresh ? `&refresh=1` : '';
      const res = await fetch(`/api/exchange-rates?base=${base}${query}`);
      if (!res.ok) {
        throw new Error('Failed to load exchange rate.');
      }
      const data = (await res.json()) as ExchangeRatePayload;
      setCachedPayload(data);
      const nextRate = data.rates?.[target];
      if (typeof nextRate === 'number' && nextRate > 0) {
        setRateInput(String(nextRate));
        setRateMeta({ updatedAt: data.updatedAt, source: data.source });
      } else {
        setRateError('Rate unavailable. Enter a custom rate below.');
      }
    } catch {
      setRateError('Could not fetch live rate. Enter a custom rate below.');
    } finally {
      setIsLoadingRate(false);
    }
  };

  useEffect(() => {
    if (!isOpen || pendingCurrency === currency) return;
    void fetchRateForTarget(currency, pendingCurrency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currency, pendingCurrency]);

  const parsedRate = useMemo(() => {
    const val = Number(rateInput);
    return Number.isFinite(val) && val > 0 ? val : null;
  }, [rateInput]);

  const hasCurrencyChange = pendingCurrency !== currency;
  const canApplyCurrency =
    hasCurrencyChange && (mode === 'symbol-only' || parsedRate !== null);

  const sampleBaseAmount =
    currency === 'IDR' || currency === 'KRW' || currency === 'JPY' ? 100000 : 100;

  if (!isOpen) return null;

  const handleApply = () => {
    if (!canApplyCurrency) return;
    if (mode === 'convert' && parsedRate) {
      onApplyCurrency(pendingCurrency, parsedRate);
    } else {
      onApplyCurrency(pendingCurrency);
    }
    setRateError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Settings
          </h2>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Currency */}
          <div className="space-y-3">
            <label
              htmlFor="settings-currency-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Display Currency
            </label>
            <select
              id="settings-currency-select"
              value={pendingCurrency}
              onChange={(e) => setPendingCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 dark:focus:border-teal-500 cursor-pointer"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} ({cur.symbol}) — {cur.name}
                </option>
              ))}
            </select>

            {hasCurrencyChange && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 space-y-3">
                <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  How should existing amounts be updated?
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('convert')}
                    className={`flex items-start gap-2.5 p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                      mode === 'convert'
                        ? 'border-teal-700 dark:border-teal-500 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-700 bg-transparent hover:bg-white/60 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <ArrowRightLeft
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        mode === 'convert'
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        Convert by exchange rate
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Convert all transactions &amp; budgets from {currency} to {pendingCurrency}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('symbol-only')}
                    className={`flex items-start gap-2.5 p-2.5 text-left rounded-lg border transition-colors cursor-pointer ${
                      mode === 'symbol-only'
                        ? 'border-teal-700 dark:border-teal-500 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-700 bg-transparent hover:bg-white/60 dark:hover:bg-slate-900/50'
                    }`}
                  >
                    <Tag
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        mode === 'symbol-only'
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        Change currency symbol only
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Keep existing numbers unchanged ({formatCurrency(sampleBaseAmount, currency)} → {formatCurrency(sampleBaseAmount, pendingCurrency)})
                      </div>
                    </div>
                  </button>
                </div>

                {mode === 'convert' && (
                  <div className="pt-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="exchange-rate-input"
                        className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
                      >
                        Exchange Rate (1 {currency} =)
                      </label>
                      <button
                        type="button"
                        disabled={isLoadingRate}
                        onClick={() => void fetchRateForTarget(currency, pendingCurrency, true)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${isLoadingRate ? 'animate-spin' : ''}`} />
                        Refresh rate
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        id="exchange-rate-input"
                        type="number"
                        step="any"
                        min="0"
                        value={rateInput}
                        onChange={(e) => setRateInput(e.target.value)}
                        placeholder={isLoadingRate ? 'Fetching live rate...' : 'Enter rate'}
                        className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/25 focus:border-teal-700 dark:focus:border-teal-500"
                      />
                      <span className="text-xs font-mono text-slate-600 dark:text-slate-300 shrink-0">
                        {pendingCurrency}
                      </span>
                    </div>

                    {rateError && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">{rateError}</p>
                    )}

                    {parsedRate !== null && (
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-400">
                        <span>
                          {formatCurrency(sampleBaseAmount, currency)} →{' '}
                          <strong className="text-slate-900 dark:text-slate-100">
                            {formatCurrency(
                              convertCurrencyAmount(sampleBaseAmount, parsedRate, pendingCurrency),
                              pendingCurrency
                            )}
                          </strong>
                        </span>
                        {rateMeta && (
                          <span>
                            {rateMeta.source === 'live' ? 'Live API' : 'Offline rate'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Theme */}
          <div>
            <div className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Appearance Theme
            </div>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              {THEME_OPTIONS.map(({ id, label, Icon }) => {
                const isActive = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onThemeChange(id)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categories */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Expense Categories
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                {categoriesCount} active {categoriesCount === 1 ? 'category' : 'categories'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCategoryManager();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Manage Categories
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
          {hasCurrencyChange ? (
            <>
              <button
                type="button"
                onClick={() => setPendingCurrency(currency)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!canApplyCurrency}
                onClick={handleApply}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Apply Currency
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 transition-colors cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
