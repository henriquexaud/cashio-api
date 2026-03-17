import { CURRENCY_PAIRS, type CurrencyPair } from "./currencies.js";

export interface Quote {
  pair: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  updatedAt: string;
}

const AWESOME_API =
  "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,GBP-BRL,BTC-BRL";
const FIAT_API = "https://open.er-api.com/v6/latest/BRL";
const BTC_API =
  "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl";

const AWESOME_KEY: Record<string, string> = {
  "USD/BRL": "USDBRL",
  "EUR/BRL": "EURBRL",
  "GBP/BRL": "GBPBRL",
  "BTC/BRL": "BTCBRL",
};

const FIAT_KEY: Record<string, string> = {
  "USD/BRL": "USD",
  "EUR/BRL": "EUR",
  "GBP/BRL": "GBP",
};

const FALLBACK_PRICES: Record<string, number> = {
  "USD/BRL": 5.28,
  "EUR/BRL": 6.06,
  "GBP/BRL": 6.99,
  "BTC/BRL": 389600,
};

interface PairState {
  open: number;
  high: number;
  low: number;
  lastDay: number;
  anchor: number;
  live: number;
}

const SPREAD_PCT: Record<string, number> = {
  "USD/BRL": 0.015,
  "EUR/BRL": 0.018,
  "GBP/BRL": 0.020,
  "BTC/BRL": 0.06,
};

const pairState = new Map<string, PairState>();

function getOrInitState(pair: string, price: number): PairState {
  const today = new Date().getDate();
  let s = pairState.get(pair);
  if (!s || s.lastDay !== today) {
    s = { open: price, high: price, low: price, lastDay: today, anchor: price, live: price };
    pairState.set(pair, s);
  }
  return s;
}

function microVary(pair: string, s: PairState): number {
  const spread = SPREAD_PCT[pair] ?? 0.02;
  const maxDelta = s.anchor * (spread / 100);
  const drift = (Math.random() - 0.5) * 2 * maxDelta;
  const meanRevert = (s.anchor - s.live) * 0.3;
  let next = s.live + drift + meanRevert;
  const floor = s.anchor * (1 - spread / 100 * 3);
  const ceil = s.anchor * (1 + spread / 100 * 3);
  next = Math.max(floor, Math.min(ceil, next));
  const decimals = pair === "BTC/BRL" ? 0 : 4;
  return +next.toFixed(decimals);
}

function buildQuoteFromPrice(cp: CurrencyPair, price: number, now: string): Quote {
  const s = getOrInitState(cp.pair, price);
  if (price > s.high) s.high = price;
  if (price < s.low) s.low = price;
  const change = +(price - s.open).toFixed(4);
  const changePercent = s.open !== 0 ? +((change / s.open) * 100).toFixed(2) : 0;
  return {
    pair: cp.pair,
    name: cp.name,
    price,
    change,
    changePercent,
    high: s.high,
    low: s.low,
    updatedAt: now,
  };
}

function interpolatedQuote(cp: CurrencyPair): Quote {
  const s = pairState.get(cp.pair);
  if (!s) return buildQuoteFromPrice(cp, FALLBACK_PRICES[cp.pair] ?? 1, new Date().toISOString());
  s.live = microVary(cp.pair, s);
  return buildQuoteFromPrice(cp, s.live, new Date().toISOString());
}

async function tryAwesome(): Promise<Quote[] | null> {
  const res = await fetch(AWESOME_API);
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status) return null;
  const now = new Date().toISOString();

  return CURRENCY_PAIRS.map((cp) => {
    const key = AWESOME_KEY[cp.pair];
    const entry = data[key];
    if (!entry) return buildQuoteFromPrice(cp, FALLBACK_PRICES[cp.pair] ?? 1, now);

    const price = parseFloat(entry.bid);
    const s = getOrInitState(cp.pair, price);
    s.anchor = price;
    s.live = price;
    const high = Math.max(parseFloat(entry.high), s.high);
    const low = Math.min(parseFloat(entry.low), s.low);
    s.high = high;
    s.low = low;

    return {
      pair: cp.pair,
      name: cp.name,
      price,
      change: parseFloat(entry.varBid),
      changePercent: parseFloat(entry.pctChange),
      high,
      low,
      updatedAt: now,
    };
  });
}

async function tryFallbackSources(): Promise<Quote[]> {
  const now = new Date().toISOString();
  const prices: Record<string, number> = {};

  try {
    const res = await fetch(FIAT_API);
    if (res.ok) {
      const data = await res.json();
      if (data.result === "success") {
        for (const cp of CURRENCY_PAIRS) {
          const key = FIAT_KEY[cp.pair];
          if (key && data.rates?.[key]) {
            prices[cp.pair] = +(1 / data.rates[key]).toFixed(4);
          }
        }
      }
    }
  } catch { /* fallback prices used */ }

  try {
    const res = await fetch(BTC_API);
    if (res.ok) {
      const data = await res.json();
      if (data.bitcoin?.brl) {
        prices["BTC/BRL"] = data.bitcoin.brl;
      }
    }
  } catch { /* fallback prices used */ }

  return CURRENCY_PAIRS.map((cp) => {
    const price = prices[cp.pair] ?? FALLBACK_PRICES[cp.pair] ?? 1;
    const s = getOrInitState(cp.pair, price);
    s.anchor = price;
    s.live = price;
    return buildQuoteFromPrice(cp, price, now);
  });
}

let cachedQuotes: Quote[] = CURRENCY_PAIRS.map((cp) =>
  buildQuoteFromPrice(cp, FALLBACK_PRICES[cp.pair] ?? 1, new Date().toISOString()),
);

async function fetchQuotes(): Promise<void> {
  try {
    const awesome = await tryAwesome();
    if (awesome) {
      cachedQuotes = awesome;
      return;
    }
  } catch { /* try fallback */ }

  try {
    cachedQuotes = await tryFallbackSources();
  } catch (err) {
    console.error("Erro ao buscar cotações:", err);
  }
}

fetchQuotes();
setInterval(fetchQuotes, 60_000);

export function tick(): Quote[] {
  return CURRENCY_PAIRS.map(interpolatedQuote);
}

export function tickSingle(pair: string): Quote | null {
  const cp = CURRENCY_PAIRS.find((c) => c.pair === pair);
  if (!cp) return null;
  return interpolatedQuote(cp);
}

export const TOTAL_PAIRS = CURRENCY_PAIRS.length;
