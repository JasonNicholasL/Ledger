import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ScanReceiptBody {
  imageBase64?: string;
  mimeType?: string;
  categories?: string[];
  todayDate?: string;
}

const SUPPORTED_CURRENCY_CODES = new Set([
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CAD',
  'AUD',
  'CHF',
  'SGD',
  'INR',
  'IDR',
  'KRW',
]);

// Approximate USD-based fallback rates used only if external rate APIs are unreachable.
const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 154,
  CAD: 1.4,
  AUD: 1.54,
  CHF: 0.88,
  SGD: 1.34,
  INR: 84.5,
  IDR: 15900,
  KRW: 1400,
};

interface CachedRatesEntry {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  source: string;
  fetchedAtMs: number;
}

const RATES_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const exchangeRatesCache = new Map<string, CachedRatesEntry>();

async function fetchExchangeRates(base: string): Promise<CachedRatesEntry> {
  const cached = exchangeRatesCache.get(base);
  if (cached && Date.now() - cached.fetchedAtMs < RATES_CACHE_TTL_MS) {
    return cached;
  }

  const filterSupported = (rawRates: Record<string, number>) => {
    const filtered: Record<string, number> = { [base]: 1 };
    for (const code of SUPPORTED_CURRENCY_CODES) {
      if (typeof rawRates[code] === 'number' && Number.isFinite(rawRates[code]) && rawRates[code] > 0) {
        filtered[code] = rawRates[code];
      }
    }
    return filtered;
  };

  // Primary: open.er-api.com (covers all 11 currencies without requiring an API key)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`https://open.er-api.com/v6/latest/${base}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (resp.ok) {
      const data = (await resp.json()) as {
        result?: string;
        time_last_update_utc?: string;
        rates?: Record<string, number>;
      };
      if (data.result === 'success' && data.rates) {
        const entry: CachedRatesEntry = {
          base,
          rates: filterSupported(data.rates),
          updatedAt: data.time_last_update_utc || new Date().toUTCString(),
          source: 'live',
          fetchedAtMs: Date.now(),
        };
        exchangeRatesCache.set(base, entry);
        return entry;
      }
    }
  } catch {
    // Fall through to secondary provider
  }

  // Secondary: api.frankfurter.app (ECB rates)
  try {
    const targets = Array.from(SUPPORTED_CURRENCY_CODES)
      .filter((c) => c !== base)
      .join(',');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(
      `https://api.frankfurter.app/latest?from=${base}&to=${targets}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (resp.ok) {
      const data = (await resp.json()) as {
        date?: string;
        rates?: Record<string, number>;
      };
      if (data.rates) {
        const entry: CachedRatesEntry = {
          base,
          rates: filterSupported(data.rates),
          updatedAt: data.date || new Date().toISOString().slice(0, 10),
          source: 'live',
          fetchedAtMs: Date.now(),
        };
        exchangeRatesCache.set(base, entry);
        return entry;
      }
    }
  } catch {
    // Fall through to offline fallback
  }

  // Fallback derived from static reference rates if offline
  const baseInUsd = FALLBACK_USD_RATES[base] || 1;
  const fallbackRates: Record<string, number> = {};
  for (const code of SUPPORTED_CURRENCY_CODES) {
    fallbackRates[code] = Number(((FALLBACK_USD_RATES[code] || 1) / baseInUsd).toFixed(6));
  }
  return {
    base,
    rates: fallbackRates,
    updatedAt: new Date().toISOString().slice(0, 10),
    source: 'fallback',
    fetchedAtMs: Date.now(),
  };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/exchange-rates', async (req: Request, res: Response) => {
    const rawBase = typeof req.query.base === 'string' ? req.query.base.toUpperCase() : 'USD';
    if (!SUPPORTED_CURRENCY_CODES.has(rawBase)) {
      res.status(400).json({ error: 'Unsupported base currency code.' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    if (forceRefresh) {
      exchangeRatesCache.delete(rawBase);
    }

    const result = await fetchExchangeRates(rawBase);
    res.json({
      base: result.base,
      rates: result.rates,
      updatedAt: result.updatedAt,
      source: result.source,
    });
  });

  app.post('/api/scan-receipt', async (req: Request, res: Response) => {
    try {
      const body = req.body as ScanReceiptBody;
      const imageBase64 = body?.imageBase64;
      const mimeType = body?.mimeType;
      const categories = Array.isArray(body?.categories) && body.categories.length > 0
        ? body.categories
        : [
            'Housing & Utilities',
            'Groceries',
            'Dining & Coffee',
            'Transportation',
            'Shopping & Home',
            'Health & Wellness',
            'Entertainment',
            'Subscriptions',
          ];
      const todayDate = typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Receipt image data is required.' });
        return;
      }

      if (!mimeType || typeof mimeType !== 'string' || !mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'A valid image MIME type is required (JPEG, PNG, or WebP).' });
        return;
      }

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const ai = getAiClient();

      const imagePart = {
        inlineData: {
          mimeType,
          data: cleanBase64,
        },
      };

      const textPart = {
        text: `Analyze this receipt or invoice image and extract the expense details.
Choose the single best matching category strictly from this list: ${categories.join(', ')}.
If the date is missing or illegible, use ${todayDate}.
Return all visible purchased line items with quantity and line total price.
If the image is clearly not a receipt, invoice, or payment confirmation, set isReceipt to false.`,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [imagePart, textPart] },
        config: {
          systemInstruction:
            'You are a precise financial receipt parser. Extract accurate merchant names, totals, dates (YYYY-MM-DD), payment methods, and itemized line items without inventing totals that contradict the receipt.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isReceipt: {
                type: Type.BOOLEAN,
                description: 'True if the image is a receipt, invoice, or payment confirmation.',
              },
              merchant: {
                type: Type.STRING,
                description: 'Store, restaurant, or vendor name.',
              },
              amount: {
                type: Type.NUMBER,
                description: 'Final total amount paid including tax and tip.',
              },
              date: {
                type: Type.STRING,
                description: 'Transaction date in YYYY-MM-DD format.',
              },
              category: {
                type: Type.STRING,
                description: 'Best matching category from the provided list.',
              },
              paymentMethod: {
                type: Type.STRING,
                description: 'Payment method if visible (e.g., Credit Card, Debit Card, Cash, Apple Pay), otherwise Card.',
              },
              notes: {
                type: Type.STRING,
                description: 'Brief 1-sentence summary of items or purchase context.',
              },
              lineItems: {
                type: Type.ARRAY,
                description: 'Purchased items listed on the receipt.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    price: { type: Type.NUMBER },
                  },
                  required: ['name', 'quantity', 'price'],
                },
              },
            },
            required: ['isReceipt', 'merchant', 'amount', 'date', 'category', 'paymentMethod', 'notes', 'lineItems'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Receipt scanner returned an empty response. Please try a clearer image.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to scan receipt.';
      console.error('Receipt scan error:', err);

      if (message.includes('GEMINI_API_KEY')) {
        res.status(500).json({ error: 'Server API key is not configured. Check Settings > Secrets.' });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({ error: 'Rate limit reached while scanning receipt. Please wait a moment and try again.' });
        return;
      }
      if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({ error: 'API key permission issue. Please verify your key in Settings > Secrets.' });
        return;
      }

      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClearLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
