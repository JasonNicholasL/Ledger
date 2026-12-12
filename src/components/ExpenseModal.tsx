import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Plus,
  Receipt,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CategoryDef,
  CurrencyCode,
  Expense,
  LineItem,
  ScannedReceiptResult,
} from '../types/finance';
import { PAYMENT_METHODS } from '../data/seedData';
import { getCurrencySymbol, getTodayDateStr } from '../utils/format';

interface ExpenseModalProps {
  isOpen: boolean;
  initialTab: 'manual' | 'receipt';
  editingExpense: Expense | null;
  categories: CategoryDef[];
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (expenseData: Omit<Expense, 'id' | 'createdAt'>, existingId?: string) => void;
}

async function compressReceiptImage(
  file: Blob
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve({ dataUrl, mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function generateSampleReceiptDataUrl(): { dataUrl: string; mimeType: string } {
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 760;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HARVEST GROCERY MARKET', 270, 64);

  ctx.font = '15px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('412 Valencia St, San Francisco, CA', 270, 92);
  ctx.fillText(`DATE: ${getTodayDateStr()}   18:42`, 270, 118);

  ctx.strokeStyle = '#94A3B8';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(40, 145);
  ctx.lineTo(500, 145);
  ctx.stroke();

  const items = [
    ['2x Organic Avocados', '$5.98'],
    ['1x Sourdough Country Loaf', '$6.50'],
    ['1x Wild Alaskan Salmon', '$19.40'],
    ['2x Oat Milk Barista', '$8.98'],
    ['1x Heirloom Tomatoes', '$4.75'],
    ['1x Extra Virgin Olive Oil', '$14.99'],
  ];

  ctx.setLineDash([]);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '18px monospace';

  let y = 190;
  for (const [label, price] of items) {
    ctx.fillText(label, 48, y);
    ctx.textAlign = 'right';
    ctx.fillText(price, 492, y);
    ctx.textAlign = 'left';
    y += 42;
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(40, y + 10);
  ctx.lineTo(500, y + 10);
  ctx.stroke();

  ctx.setLineDash([]);
  y += 50;
  ctx.font = '18px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('SUBTOTAL', 48, y);
  ctx.textAlign = 'right';
  ctx.fillText('$60.60', 492, y);

  y += 34;
  ctx.textAlign = 'left';
  ctx.fillText('TAX (8.625%)', 48, y);
  ctx.textAlign = 'right';
  ctx.fillText('$5.23', 492, y);

  y += 46;
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px monospace';
  ctx.fillStyle = '#0F172A';
  ctx.fillText('TOTAL PAID', 48, y);
  ctx.textAlign = 'right';
  ctx.fillText('$65.83', 492, y);

  y += 48;
  ctx.textAlign = 'left';
  ctx.font = '16px monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText('PAYMENT: VISA CREDIT **** 4821', 48, y);
  ctx.textAlign = 'center';
  ctx.fillText('THANK YOU FOR SHOPPING LOCAL', 270, y + 60);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    mimeType: 'image/png',
  };
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  isOpen,
  initialTab,
  editingExpense,
  categories,
  currency,
  onClose,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<'manual' | 'receipt'>(initialTab);
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'groceries');
  const [paymentMethod, setPaymentMethod] = useState<string>('Credit Card');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState<'manual' | 'receipt'>('manual');
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanComplete, setScanComplete] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExpense) {
      const hasValidCategory = categories.some((c) => c.id === editingExpense.categoryId);
      setActiveTab('manual');
      setMerchant(editingExpense.merchant);
      setAmount(editingExpense.amount.toFixed(2));
      setDate(editingExpense.date);
      setCategoryId(
        hasValidCategory
          ? editingExpense.categoryId
          : (categories[0]?.id ?? 'groceries')
      );
      setPaymentMethod(editingExpense.paymentMethod);
      setNotes(editingExpense.notes);
      setSource(editingExpense.source);
      setLineItems(editingExpense.lineItems ?? []);
      setPreviewUrl(null);
      setScanError(null);
      setScanComplete(false);
    } else {
      setActiveTab(initialTab);
      setMerchant('');
      setAmount('');
      setDate(getTodayDateStr());
      setCategoryId(categories[1]?.id ?? categories[0]?.id ?? 'groceries');
      setPaymentMethod('Credit Card');
      setNotes('');
      setSource(initialTab === 'receipt' ? 'receipt' : 'manual');
      setLineItems([]);
      setPreviewUrl(null);
      setScanError(null);
      setScanComplete(false);
    }
  }, [isOpen, initialTab, editingExpense, categories]);

  if (!isOpen) return null;

  const runReceiptScan = async (dataUrl: string, mimeType: string) => {
    setPreviewUrl(dataUrl);
    setIsScanning(true);
    setScanError(null);
    setScanComplete(false);

    try {
      const response = await fetch('/api/scan-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          categories: categories.map((c) => c.name),
          todayDate: getTodayDateStr(),
        }),
      });

      const data = (await response.json()) as ScannedReceiptResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Failed to scan receipt.');
      }

      if (data.isReceipt === false) {
        setScanError(
          'This image does not appear to be a receipt or invoice. Please upload a clearer receipt photo or enter the details manually.'
        );
        return;
      }

      const matchedCat =
        categories.find(
          (c) => c.name.toLowerCase() === String(data.category || '').toLowerCase()
        ) ??
        categories.find((c) =>
          String(data.category || '')
            .toLowerCase()
            .includes(c.name.toLowerCase().split(' ')[0])
        ) ??
        categories[0];

      setMerchant(data.merchant || 'Unknown Merchant');
      setAmount(
        typeof data.amount === 'number' && Number.isFinite(data.amount)
          ? data.amount.toFixed(2)
          : ''
      );
      setDate(
        typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
          ? data.date
          : getTodayDateStr()
      );
      if (matchedCat) setCategoryId(matchedCat.id);
      setPaymentMethod(data.paymentMethod || 'Credit Card');
      setNotes(data.notes || '');
      setLineItems(Array.isArray(data.lineItems) ? data.lineItems : []);
      setSource('receipt');
      setScanComplete(true);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Unable to process receipt.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setScanError('Please select a JPEG, PNG, or WebP receipt image.');
      return;
    }
    try {
      const { dataUrl, mimeType } = await compressReceiptImage(file);
      await runReceiptScan(dataUrl, mimeType);
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Failed to read image.');
    }
  };

  const handleTestSampleReceipt = async () => {
    const { dataUrl, mimeType } = generateSampleReceiptDataUrl();
    await runReceiptScan(dataUrl, mimeType);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!merchant.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      return;
    }

    onSave(
      {
        merchant: merchant.trim(),
        amount: Math.round(numAmount * 100) / 100,
        date,
        categoryId,
        paymentMethod,
        notes: notes.trim(),
        source,
        lineItems: lineItems.length > 0 ? lineItems : undefined,
      },
      editingExpense?.id
    );
    onClose();
  };

  const handleAddEmptyLineItem = () => {
    setLineItems((prev) => [...prev, { name: '', quantity: 1, price: 0 }]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/70 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? 'Edit Expense' : 'Log Expense'}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl overflow-hidden shadow-xl my-auto">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              {editingExpense ? 'Edit Expense' : 'Log Expense'}
            </h2>
            {!editingExpense && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTab('receipt')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'receipt'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Scan Receipt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('manual');
                    setSource('manual');
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    activeTab === 'manual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Manual Entry
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[82vh] overflow-y-auto space-y-6">
          {/* Receipt Upload / Preview Area */}
          {activeTab === 'receipt' && !editingExpense && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    handleFileSelected(file);
                  }}
                  className={`border border-dashed rounded-xl p-5 text-center transition-colors ${
                    isDragging
                      ? 'border-teal-700 dark:border-teal-500 bg-teal-50/60 dark:bg-teal-950/30'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />

                  {previewUrl ? (
                    <div className="space-y-3">
                      <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 max-h-64 flex items-center justify-center">
                        <img
                          src={previewUrl}
                          alt="Uploaded receipt preview"
                          referrerPolicy="no-referrer"
                          className="max-h-64 w-auto object-contain"
                        />
                        {isScanning && (
                          <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center text-white gap-2 px-4">
                            <Loader2 className="w-6 h-6 animate-spin" />
                            <span className="text-xs font-medium">
                              Extracting merchant, total &amp; line items...
                            </span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isScanning}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                      >
                        Upload Different Receipt
                      </button>
                    </div>
                  ) : (
                    <div className="py-4 space-y-3">
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-teal-700 dark:text-teal-400">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Drop a receipt photo here
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          JPG, PNG, or WebP
                        </p>
                      </div>
                      <div className="flex flex-col gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full px-3.5 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 cursor-pointer"
                        >
                          Choose Receipt Image
                        </button>
                        <button
                          type="button"
                          onClick={handleTestSampleReceipt}
                          className="w-full px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          Try With Generated Sample Receipt
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-4">
                {scanError && (
                  <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                    <span>{scanError}</span>
                  </div>
                )}

                {scanComplete && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-300 flex items-center justify-between">
                    <span className="font-medium">
                      Receipt parsed successfully. Review fields below before saving.
                    </span>
                  </div>
                )}

                {!previewUrl && !scanError && (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-400 space-y-2">
                    <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      Automatic Receipt Extraction
                    </div>
                    <p className="leading-relaxed">
                      Upload any receipt image to extract totals, dates, categories, and line items before saving.
                    </p>
                  </div>
                )}

                {/* Expense Form inside Receipt Split */}
                <ExpenseFormFields
                  merchant={merchant}
                  setMerchant={setMerchant}
                  amount={amount}
                  setAmount={setAmount}
                  date={date}
                  setDate={setDate}
                  categoryId={categoryId}
                  setCategoryId={setCategoryId}
                  paymentMethod={paymentMethod}
                  setPaymentMethod={setPaymentMethod}
                  notes={notes}
                  setNotes={setNotes}
                  categories={categories}
                  currency={currency}
                  lineItems={lineItems}
                  setLineItems={setLineItems}
                  onAddLineItem={handleAddEmptyLineItem}
                  onSubmit={handleSubmit}
                  onCancel={onClose}
                  submitLabel={editingExpense ? 'Save Changes' : 'Save Scanned Expense'}
                  disabled={isScanning}
                />
              </div>
            </div>
          )}

          {/* Full-width Form for Manual / Edit */}
          {(activeTab === 'manual' || editingExpense) && (
            <ExpenseFormFields
              merchant={merchant}
              setMerchant={setMerchant}
              amount={amount}
              setAmount={setAmount}
              date={date}
              setDate={setDate}
              categoryId={categoryId}
              setCategoryId={setCategoryId}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              notes={notes}
              setNotes={setNotes}
              categories={categories}
              currency={currency}
              lineItems={lineItems}
              setLineItems={setLineItems}
              onAddLineItem={handleAddEmptyLineItem}
              onSubmit={handleSubmit}
              onCancel={onClose}
              submitLabel={editingExpense ? 'Save Changes' : 'Add Expense'}
              disabled={false}
            />
          )}
        </div>
      </div>
    </div>
  );
};

interface ExpenseFormFieldsProps {
  merchant: string;
  setMerchant: (v: string) => void;
  amount: string;
  setAmount: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  categoryId: string;
  setCategoryId: (v: string) => void;
  paymentMethod: string;
  setPaymentMethod: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
  categories: CategoryDef[];
  currency: CurrencyCode;
  lineItems: LineItem[];
  setLineItems: React.Dispatch<React.SetStateAction<LineItem[]>>;
  onAddLineItem: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  submitLabel: string;
  disabled: boolean;
}

const ExpenseFormFields: React.FC<ExpenseFormFieldsProps> = ({
  merchant,
  setMerchant,
  amount,
  setAmount,
  date,
  setDate,
  categoryId,
  setCategoryId,
  paymentMethod,
  setPaymentMethod,
  notes,
  setNotes,
  categories,
  currency,
  lineItems,
  setLineItems,
  onAddLineItem,
  onSubmit,
  onCancel,
  submitLabel,
  disabled,
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Merchant / Payee
          </label>
          <input
            type="text"
            required
            maxLength={80}
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g., Trader Joe’s"
            className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Total Amount ({currency})
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-mono text-xs">
              {getCurrencySymbol(currency)}
            </span>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full pl-9 pr-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Date
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Category
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Payment Method
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
          >
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
            {!PAYMENT_METHODS.includes(paymentMethod as (typeof PAYMENT_METHODS)[number]) &&
              paymentMethod && <option value={paymentMethod}>{paymentMethod}</option>}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
          Notes
        </label>
        <input
          type="text"
          maxLength={200}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional description or receipt memo"
          className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 dark:focus:border-teal-500"
        />
      </div>

      {/* Line Items Editor */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Line Items ({lineItems.length})
          </span>
          <button
            type="button"
            onClick={onAddLineItem}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            Add Item
          </button>
        </div>
        {lineItems.length > 0 && (
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {lineItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={item.name}
                  placeholder="Item description"
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) => (i === idx ? { ...li, name: e.target.value } : li))
                    )
                  }
                  className="col-span-6 px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={item.quantity}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) =>
                        i === idx ? { ...li, quantity: Number(e.target.value) || 1 } : li
                      )
                    )
                  }
                  className="col-span-2 px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.price}
                  onChange={(e) =>
                    setLineItems((prev) =>
                      prev.map((li, i) =>
                        i === idx ? { ...li, price: Number(e.target.value) || 0 } : li
                      )
                    )
                  }
                  className="col-span-3 px-2 py-1.5 text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  aria-label="Remove line item"
                  onClick={() =>
                    setLineItems((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="col-span-1 p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={disabled}
          className="px-4 py-2 text-xs font-medium text-white bg-teal-700 dark:bg-teal-600 rounded-lg hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 cursor-pointer"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
};
