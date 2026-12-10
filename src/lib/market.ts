import type { AssetKey, PriceMap } from './types';

export interface AssetMeta {
  key: AssetKey;
  name: string;
  short: string;
  group: 'gold' | 'currency';
  unit: string;
  detail: string;
}

export const ASSETS: Record<AssetKey, AssetMeta> = {
  gramGold: { key: 'gramGold', name: 'Gram Altın', short: 'Gram', group: 'gold', unit: 'gr', detail: '24 ayar' },
  quarterGold: { key: 'quarterGold', name: 'Çeyrek Altın', short: 'Çeyrek', group: 'gold', unit: 'adet', detail: '22 ayar · 1,75 gr' },
  halfGold: { key: 'halfGold', name: 'Yarım Altın', short: 'Yarım', group: 'gold', unit: 'adet', detail: '22 ayar · 3,5 gr' },
  fullGold: { key: 'fullGold', name: 'Tam Altın', short: 'Tam', group: 'gold', unit: 'adet', detail: '22 ayar · 7 gr' },
  usd: { key: 'usd', name: 'Amerikan Doları', short: 'USD', group: 'currency', unit: '$', detail: 'USD/TRY' },
  eur: { key: 'eur', name: 'Euro', short: 'EUR', group: 'currency', unit: '€', detail: 'EUR/TRY' },
};

export const ASSET_ORDER: AssetKey[] = ['gramGold', 'quarterGold', 'halfGold', 'fullGold', 'usd', 'eur'];

export const SAMPLE_PRICES: PriceMap = {
  gramGold: 510_000,
  quarterGold: 842_000,
  halfGold: 1_684_000,
  fullGold: 3_368_000,
  usd: 4_267,
  eur: 4_723,
};

export type PriceSource = 'sample' | 'live';
export type PriceChangeMap = Partial<Record<AssetKey, number>>;

export interface MarketSnapshot {
  prices: PriceMap;
  buying: PriceMap;
  changes: PriceChangeMap;
  source: PriceSource;
  updatedAt: string;
}

const TRUNCGIL_TODAY_URL = 'https://finance.truncgil.com/api/today.json';
const FRANKFURTER_FX_URL = 'https://api.frankfurter.app/latest?from=TRY&to=USD,EUR';

const TRUNCGIL_KEY_MAP: Record<AssetKey, string[]> = {
  gramGold: ['GRA', 'gram-altin', 'GRAMALTIN'],
  quarterGold: ['CEYREKALTIN', 'ceyrek-altin'],
  halfGold: ['YARIMALTIN', 'yarim-altin'],
  fullGold: ['TAMALTIN', 'tam-altin', 'CUMHURIYETALTINI'],
  usd: ['USD'],
  eur: ['EUR'],
};

function parseLocaleNumber(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : null;
  if (typeof val === 'string') {
    let cleaned = val.replace(/[%$\u20BA\u20AC\s]/g, '').trim();
    if (!cleaned) return null;
    const hasComma = cleaned.includes(',');
    const hasDot = cleaned.includes('.');
    if (hasComma && hasDot) {
      if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
        cleaned = cleaned.replace(/\./g, '').replace(',', '.');
      } else {
        cleaned = cleaned.replace(/,/g, '');
      }
    } else if (hasComma) {
      cleaned = cleaned.replace(',', '.');
    }
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function parseChangePercent(val: unknown): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[%\s]/g, '').trim().replace(',', '.');
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
  }
  return null;
}

function toKurus(tryVal: number | null): number | undefined {
  if (tryVal == null || !Number.isFinite(tryVal) || tryVal <= 0) return undefined;
  return Math.round(tryVal * 100);
}

export function parseTruncgil(raw: unknown): MarketSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const ratesObj = obj.Rates && typeof obj.Rates === 'object' ? (obj.Rates as Record<string, unknown>) : obj;

  const prices: PriceMap = {};
  const buying: PriceMap = {};
  const changes: PriceChangeMap = {};

  for (const key of ASSET_ORDER) {
    let entry: Record<string, unknown> | null = null;
    for (const alias of TRUNCGIL_KEY_MAP[key]) {
      const candidate = ratesObj[alias];
      if (candidate && typeof candidate === 'object') {
        entry = candidate as Record<string, unknown>;
        break;
      }
    }
    if (!entry) continue;
    const sell = toKurus(parseLocaleNumber(entry.Selling ?? entry.Satış ?? entry.Satis));
    const buy = toKurus(parseLocaleNumber(entry.Buying ?? entry.Alış ?? entry.Alis));
    const chg = parseChangePercent(entry.Change ?? entry.Değişim ?? entry.Degisim);
    if (sell !== undefined) prices[key] = sell;
    else if (buy !== undefined) prices[key] = buy;
    if (buy !== undefined) buying[key] = buy;
    if (chg !== null) changes[key] = chg;
  }

  if (Object.keys(prices).length === 0) return null;

  return {
    prices,
    buying,
    changes,
    source: 'live',
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchLiveMarketSnapshot(): Promise<MarketSnapshot> {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(TRUNCGIL_TODAY_URL, { signal: controller.signal });
    clearTimeout(t);
    if (res.ok) {
      const parsed = parseTruncgil(await res.json());
      if (parsed) return parsed;
    }
  } catch {
    // Fallback below
  }

  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(FRANKFURTER_FX_URL, { signal: controller.signal });
    clearTimeout(t);
    if (res.ok) {
      const json = (await res.json()) as { rates?: { USD?: number; EUR?: number } };
      if (json.rates?.USD || json.rates?.EUR) {
        return {
          prices: {
            ...SAMPLE_PRICES,
            usd: json.rates.USD ? Math.round((1 / json.rates.USD) * 100) : SAMPLE_PRICES.usd,
            eur: json.rates.EUR ? Math.round((1 / json.rates.EUR) * 100) : SAMPLE_PRICES.eur,
          },
          buying: {},
          changes: {},
          source: 'live',
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Use sample fallback
  }

  return {
    prices: SAMPLE_PRICES,
    buying: {},
    changes: {},
    source: 'sample',
    updatedAt: new Date().toISOString(),
  };
}
