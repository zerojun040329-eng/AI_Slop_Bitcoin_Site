import type {
  DatAggregateFlowPoint,
  DatCompanyDetail,
  DatCompanyRegistryEntry,
  DatCompanySummary,
  DatDailyValuationPoint,
  DatDashboardResponse,
  DatDebtMaturityBucket,
  DatEfficiencyMetrics,
  DatMarketOverview,
  DatPeerHolding,
  DatProvenanceSource,
  DatQuarterlyPoint,
  DatRegimePremiumStats,
  DatStressScenario,
} from '../../src/types/dat.ts';

/**
 * Extensible DAT Company Registry.
 * Add new listed Bitcoin Treasury companies here; the backend pipeline and UI
 * automatically include them in comparison, valuation, capital structure, and efficiency tabs.
 */
export const DAT_COMPANY_REGISTRY: readonly DatCompanyRegistryEntry[] = [
  {
    id: 'mstr',
    ticker: 'MSTR',
    yahooSymbol: 'MSTR',
    name: 'Strategy',
    shortName: 'Strategy',
    exchange: 'NASDAQ',
    country: 'US',
    nativeCurrency: 'USD',
    secCik: '0001050446',
    cgSymbolHints: ['MSTR.US', 'MSTR'],
    cgNameHints: ['Strategy', 'MicroStrategy'],
    businessModel: 'Pure DAT',
  },
  {
    id: 'metaplanet',
    ticker: '3350.T',
    yahooSymbol: '3350.T',
    name: 'Metaplanet',
    shortName: 'Metaplanet',
    exchange: 'TSE',
    country: 'JP',
    nativeCurrency: 'JPY',
    secCik: null,
    cgSymbolHints: ['3350.T', '3350'],
    cgNameHints: ['Metaplanet'],
    businessModel: 'Pure DAT',
  },
  {
    id: 'mara',
    ticker: 'MARA',
    yahooSymbol: 'MARA',
    name: 'MARA Holdings',
    shortName: 'MARA',
    exchange: 'NASDAQ',
    country: 'US',
    nativeCurrency: 'USD',
    secCik: '0001507605',
    cgSymbolHints: ['MARA.US', 'MARA'],
    cgNameHints: ['MARA Holdings', 'Marathon Digital'],
    businessModel: 'Miner + DAT',
  },
  {
    id: 'xxi',
    ticker: 'XXI',
    yahooSymbol: 'XXI',
    name: 'Twenty One Capital',
    shortName: 'Twenty One',
    exchange: 'NYSE',
    country: 'US',
    nativeCurrency: 'USD',
    secCik: '0002070457',
    cgSymbolHints: ['XXI.US', 'XXI'],
    cgNameHints: ['Twenty One Capital'],
    businessModel: 'Bitcoin Treasury',
  },
] as const;

export interface DatServiceAdapters {
  getBtcSpotUsd: () => Promise<number>;
  getBtcDailyHistory: () => Promise<Array<{ date: string; priceUsd: number }>>;
}

interface CacheSlot<T> {
  value: T;
  fetchedAt: string;
  expiresAt: number;
}

interface CoinGeckoTreasuryCompany {
  name: string;
  symbol: string;
  country: string;
  total_holdings: number;
  total_entry_value_usd: number;
  total_current_value_usd: number;
  percentage_of_total_supply: number;
}

interface CoinGeckoTreasuryResponse {
  total_holdings: number;
  total_value_usd: number;
  market_cap_dominance: number;
  companies: CoinGeckoTreasuryCompany[];
}

interface YahooQuoteRecord {
  symbol: string;
  currency?: string;
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  marketCap?: number;
  sharesOutstanding?: number;
}

interface YahooAuthSession {
  cookie: string;
  crumb: string;
}

interface YahooDailyChart {
  symbol: string;
  currency: string;
  regularMarketPrice: number | null;
  change1dPct: number | null;
  points: Array<{ date: string; close: number }>;
}

interface YahooQuarterlyFundamentals {
  totalDebt: Map<string, number>;
  cash: Map<string, number>;
  shares: Map<string, number>;
  preferredEquity: Map<string, number>;
  equityIssuance: Map<string, number>;
  debtIssuance: Map<string, number>;
  interestExpense: Map<string, number>;
}

interface SecFactUnitRow {
  end?: string;
  start?: string;
  val?: number;
  form?: string;
  filed?: string;
  frame?: string;
}

interface SecCompanyFactsResponse {
  entityName?: string;
  facts?: Record<
    string,
    Record<
      string,
      {
        units?: Record<string, SecFactUnitRow[]>;
      }
    >
  >;
}

interface SecExtractedQuarterly {
  entityName: string | null;
  latestForm: string | null;
  latestFiledDate: string | null;
  quarters: Map<
    string,
    {
      btcUnits: number | null;
      btcCostUsd: number | null;
      btcFairValueUsd: number | null;
      cashUsd: number | null;
      longTermDebtUsd: number | null;
      convertibleDebtUsd: number | null;
      preferredStockUsd: number | null;
      sharesOutstanding: number | null;
      equityProceedsUsd: number | null;
      convertibleProceedsUsd: number | null;
      preferredProceedsUsd: number | null;
      interestExpenseUsd: number | null;
      preferredDividendUsd: number | null;
      filedDate: string | null;
    }
  >;
  debtMaturities: DatDebtMaturityBucket[];
}

const YAHOO_UA = 'Mozilla/5.0';
const SEC_UA = 'BtcAnalyticsDesk research@btcdesk.local';

function toQuarterLabel(isoDate: string): string {
  const [year, monthStr] = isoDate.split('-');
  const month = Number(monthStr);
  const q = Math.min(4, Math.max(1, Math.ceil(month / 3)));
  return `${year} Q${q}`;
}

function normalizeQuarterBucket(isoDate: string): string {
  // Align filing dates like 2025-12-31 or 2026-01-01 or 2026-10-29 to nearest standard calendar quarter-end when close,
  // or keep exact YYYY-MM-DD if distinct.
  const [yStr, mStr, dStr] = isoDate.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return isoDate;
  if (m === 3 && d >= 28) return `${yStr}-03-31`;
  if (m === 6 && d >= 28) return `${yStr}-06-30`;
  if (m === 9 && d >= 28) return `${yStr}-09-30`;
  if (m === 12 && d >= 28) return `${yStr}-12-31`;
  const q = Math.ceil(m / 3);
  const qEndMonth = String(q * 3).padStart(2, '0');
  const qEndDay = q === 1 || q === 4 ? '31' : '30';
  return `${yStr}-${qEndMonth}-${qEndDay}`;
}

async function fetchJsonSafe<T>(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 12_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} (${url}): ${txt.slice(0, 140)}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export class DatService {
  private readonly adapters: DatServiceAdapters;
  private readonly cache = new Map<string, CacheSlot<unknown>>();
  private readonly inFlight = new Map<string, Promise<{ value: unknown; fetchedAt: string }>>();

  constructor(adapters: DatServiceAdapters) {
    this.adapters = adapters;
  }

  private async cachedLoad<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
    forceRefresh = false,
  ): Promise<{ value: T; fetchedAt: string }> {
    const now = Date.now();
    const existing = this.cache.get(key) as CacheSlot<T> | undefined;
    if (!forceRefresh && existing && existing.expiresAt > now) {
      return { value: existing.value, fetchedAt: existing.fetchedAt };
    }

    const pending = this.inFlight.get(key);
    if (pending) {
      const res = await pending;
      return { value: res.value as T, fetchedAt: res.fetchedAt };
    }

    const job = (async () => {
      try {
        const value = await loader();
        const fetchedAt = new Date().toISOString();
        this.cache.set(key, {
          value,
          fetchedAt,
          expiresAt: Date.now() + ttlMs,
        });
        return { value, fetchedAt };
      } catch (err) {
        if (existing) {
          // Graceful stale fallback if upstream rate-limits temporarily
          return { value: existing.value, fetchedAt: existing.fetchedAt };
        }
        throw err;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, job);
    const res = await job;
    return { value: res.value as T, fetchedAt: res.fetchedAt };
  }

  private async getCoinGeckoTreasury(forceRefresh = false) {
    return this.cachedLoad<CoinGeckoTreasuryResponse>(
      'cg:public_treasury:btc',
      30 * 60_000,
      async () =>
        fetchJsonSafe<CoinGeckoTreasuryResponse>(
          'https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin',
          { 'User-Agent': 'btc-analytics-desk/1.0' },
          10_000,
        ),
      forceRefresh,
    );
  }

  private async getYahooAuth(forceRefresh = false) {
    return this.cachedLoad<YahooAuthSession>(
      'yf:auth',
      20 * 60_000,
      async () => {
        const cRes = await fetch('https://fc.yahoo.com', {
          headers: { 'User-Agent': YAHOO_UA },
          signal: AbortSignal.timeout(8000),
        });
        const rawCookies =
          typeof cRes.headers.getSetCookie === 'function'
            ? cRes.headers.getSetCookie()
            : (cRes.headers.get('set-cookie') ?? '').split(/,(?=\s*[A-Za-z0-9_-]+=)/);
        const cookie = rawCookies
          .map((part) => part.split(';')[0].trim())
          .filter(Boolean)
          .join('; ');
        const crumbRes = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', {
          headers: { 'User-Agent': YAHOO_UA, Cookie: cookie },
          signal: AbortSignal.timeout(8000),
        });
        if (!crumbRes.ok) {
          throw new Error(`Yahoo crumb HTTP ${crumbRes.status}`);
        }
        const crumb = (await crumbRes.text()).trim();
        if (!crumb) throw new Error('Empty Yahoo crumb');
        return { cookie, crumb };
      },
      forceRefresh,
    );
  }

  private async getYahooQuotes(symbols: readonly string[], forceRefresh = false) {
    return this.cachedLoad<Map<string, YahooQuoteRecord>>(
      `yf:quotes:${symbols.join(',')}`,
      5 * 60_000,
      async () => {
        const auth = await this.getYahooAuth(forceRefresh);
        const url = `https://query2.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
          symbols.join(','),
        )}&crumb=${encodeURIComponent(auth.value.crumb)}`;
        const json = await fetchJsonSafe<{
          quoteResponse?: { result?: YahooQuoteRecord[] };
        }>(url, { 'User-Agent': YAHOO_UA, Cookie: auth.value.cookie }, 10_000);
        const map = new Map<string, YahooQuoteRecord>();
        for (const rec of json.quoteResponse?.result ?? []) {
          if (rec.symbol) {
            map.set(rec.symbol, rec);
          }
        }
        return map;
      },
      forceRefresh,
    );
  }

  private async getYahooChart(symbol: string, range = '2y', forceRefresh = false) {
    return this.cachedLoad<YahooDailyChart>(
      `yf:chart:${symbol}:${range}`,
      30 * 60_000,
      async () => {
        const url = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
          symbol,
        )}?range=${encodeURIComponent(range)}&interval=1d`;
        const json = await fetchJsonSafe<{
          chart?: {
            result?: Array<{
              meta?: {
                symbol?: string;
                currency?: string;
                regularMarketPrice?: number;
                chartPreviousClose?: number;
                previousClose?: number;
              };
              timestamp?: number[];
              indicators?: {
                quote?: Array<{ close?: Array<number | null> }>;
              };
            }>;
          };
        }>(url, { 'User-Agent': YAHOO_UA }, 10_000);
        const res = json.chart?.result?.[0];
        if (!res) throw new Error(`Yahoo chart missing for ${symbol}`);

        const timestamps = res.timestamp ?? [];
        const closes = res.indicators?.quote?.[0]?.close ?? [];
        const byDate = new Map<string, number>();
        for (let i = 0; i < timestamps.length; i++) {
          const ts = timestamps[i];
          const c = closes[i];
          if (typeof ts === 'number' && typeof c === 'number' && Number.isFinite(c) && c > 0) {
            byDate.set(new Date(ts * 1000).toISOString().slice(0, 10), c);
          }
        }
        const points = [...byDate.entries()]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, close]) => ({ date, close }));

        const regularMarketPrice =
          typeof res.meta?.regularMarketPrice === 'number' && res.meta.regularMarketPrice > 0
            ? res.meta.regularMarketPrice
            : points[points.length - 1]?.close ?? null;

        let change1dPct: number | null = null;
        if (points.length >= 2 && regularMarketPrice !== null) {
          const prev = points[points.length - 2].close;
          if (prev > 0) change1dPct = ((regularMarketPrice - prev) / prev) * 100;
        }

        return {
          symbol,
          currency: res.meta?.currency ?? 'USD',
          regularMarketPrice,
          change1dPct,
          points,
        };
      },
      forceRefresh,
    );
  }

  private async getYahooFundamentals(symbol: string, forceRefresh = false) {
    return this.cachedLoad<YahooQuarterlyFundamentals>(
      `yf:ts:${symbol}`,
      6 * 3_600_000,
      async () => {
        const types = [
          'quarterlyTotalDebt',
          'quarterlyCashAndCashEquivalents',
          'quarterlyOrdinarySharesNumber',
          'quarterlyPreferredStockEquity',
          'quarterlyIssuanceOfCapitalStock',
          'quarterlyIssuanceOfDebt',
          'quarterlyInterestExpense',
        ].join(',');
        const period2 = Math.floor(Date.now() / 1000) + 86_400 * 30;
        const period1 = period2 - 86_400 * 365 * 4;
        const url = `https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(
          symbol,
        )}?type=${types}&period1=${period1}&period2=${period2}`;
        const json = await fetchJsonSafe<{
          timeseries?: {
            result?: Array<
              Record<string, unknown> & {
                meta?: { type?: string[] };
              }
            >;
          };
        }>(url, { 'User-Agent': YAHOO_UA }, 10_000);

        const extractMap = (typeKey: string): Map<string, number> => {
          const out = new Map<string, number>();
          const entry = (json.timeseries?.result ?? []).find(
            (r) => r.meta?.type?.[0] === typeKey,
          );
          if (!entry) return out;
          const arr = entry[typeKey];
          if (!Array.isArray(arr)) return out;
          for (const pt of arr as Array<{
            asOfDate?: string;
            reportedValue?: { raw?: number };
          }>) {
            const raw = pt?.reportedValue?.raw;
            if (pt?.asOfDate && typeof raw === 'number' && Number.isFinite(raw)) {
              out.set(normalizeQuarterBucket(pt.asOfDate), raw);
            }
          }
          return out;
        };

        return {
          totalDebt: extractMap('quarterlyTotalDebt'),
          cash: extractMap('quarterlyCashAndCashEquivalents'),
          shares: extractMap('quarterlyOrdinarySharesNumber'),
          preferredEquity: extractMap('quarterlyPreferredStockEquity'),
          equityIssuance: extractMap('quarterlyIssuanceOfCapitalStock'),
          debtIssuance: extractMap('quarterlyIssuanceOfDebt'),
          interestExpense: extractMap('quarterlyInterestExpense'),
        };
      },
      forceRefresh,
    );
  }

  private async getSecCompanyFacts(cik: string, forceRefresh = false) {
    const padded = cik.padStart(10, '0');
    return this.cachedLoad<SecExtractedQuarterly>(
      `sec:facts:${padded}`,
      6 * 3_600_000,
      async () => {
        const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${padded}.json`;
        const json = await fetchJsonSafe<SecCompanyFactsResponse>(
          url,
          { 'User-Agent': SEC_UA },
          14_000,
        );

        const quarters = new Map<
          string,
          {
            btcUnits: number | null;
            btcCostUsd: number | null;
            btcFairValueUsd: number | null;
            cashUsd: number | null;
            longTermDebtUsd: number | null;
            convertibleDebtUsd: number | null;
            preferredStockUsd: number | null;
            sharesOutstanding: number | null;
            equityProceedsUsd: number | null;
            convertibleProceedsUsd: number | null;
            preferredProceedsUsd: number | null;
            interestExpenseUsd: number | null;
            preferredDividendUsd: number | null;
            filedDate: string | null;
          }
        >();

        const ensureQ = (qEnd: string) => {
          const existing = quarters.get(qEnd);
          if (existing) return existing;
          const blank = {
            btcUnits: null,
            btcCostUsd: null,
            btcFairValueUsd: null,
            cashUsd: null,
            longTermDebtUsd: null,
            convertibleDebtUsd: null,
            preferredStockUsd: null,
            sharesOutstanding: null,
            equityProceedsUsd: null,
            convertibleProceedsUsd: null,
            preferredProceedsUsd: null,
            interestExpenseUsd: null,
            preferredDividendUsd: null,
            filedDate: null,
          };
          quarters.set(qEnd, blank);
          return blank;
        };

        const extractInstantSeries = (
          ns: string,
          tag: string,
          preferredUnit?: string,
        ): Map<string, { val: number; filed: string; form: string }> => {
          const out = new Map<string, { val: number; filed: string; form: string }>();
          const units = json.facts?.[ns]?.[tag]?.units;
          if (!units) return out;
          const rows =
            (preferredUnit ? units[preferredUnit] : undefined) ??
            units.USD ??
            units.shares ??
            Object.values(units)[0] ??
            [];
          for (const row of rows) {
            if (!row.end || typeof row.val !== 'number' || !Number.isFinite(row.val)) continue;
            if (row.form && !['10-Q', '10-K', '10-Q/A', '10-K/A'].includes(row.form)) continue;
            const qEnd = normalizeQuarterBucket(row.end);
            const filed = row.filed ?? row.end;
            const prev = out.get(qEnd);
            if (!prev || filed >= prev.filed) {
              out.set(qEnd, { val: row.val, filed, form: row.form ?? '' });
            }
          }
          return out;
        };

        const extractSingleQuarterFlow = (
          ns: string,
          tag: string,
        ): Map<string, { val: number; filed: string }> => {
          const out = new Map<string, { val: number; filed: string }>();
          const units = json.facts?.[ns]?.[tag]?.units;
          if (!units) return out;
          const rows = units.USD ?? Object.values(units)[0] ?? [];
          for (const row of rows) {
            if (!row.end || !row.start || typeof row.val !== 'number' || !Number.isFinite(row.val)) {
              continue;
            }
            const days =
              (Date.parse(row.end) - Date.parse(row.start)) / 86_400_000;
            if (days < 70 || days > 115) continue;
            const qEnd = normalizeQuarterBucket(row.end);
            const filed = row.filed ?? row.end;
            const prev = out.get(qEnd);
            if (!prev || filed >= prev.filed) {
              out.set(qEnd, { val: row.val, filed });
            }
          }
          return out;
        };

        let latestForm: string | null = null;
        let latestFiledDate: string | null = null;
        const trackLatest = (filed: string, form: string) => {
          if (!latestFiledDate || filed > latestFiledDate) {
            latestFiledDate = filed;
            latestForm = form || null;
          }
        };

        for (const [qEnd, r] of extractInstantSeries('us-gaap', 'CryptoAssetNumberOfUnits')) {
          const q = ensureQ(qEnd);
          q.btcUnits = r.val;
          q.filedDate = r.filed;
          trackLatest(r.filed, r.form);
        }
        for (const [qEnd, r] of extractInstantSeries('us-gaap', 'CryptoAssetCost', 'USD')) {
          const q = ensureQ(qEnd);
          q.btcCostUsd = r.val;
          q.filedDate = q.filedDate ?? r.filed;
          trackLatest(r.filed, r.form);
        }
        for (const [qEnd, r] of extractInstantSeries('us-gaap', 'CryptoAssetFairValue', 'USD')) {
          const q = ensureQ(qEnd);
          q.btcFairValueUsd = r.val;
          trackLatest(r.filed, r.form);
        }
        for (const [qEnd, r] of extractInstantSeries(
          'us-gaap',
          'CashAndCashEquivalentsAtCarryingValue',
          'USD',
        )) {
          ensureQ(qEnd).cashUsd = r.val;
          trackLatest(r.filed, r.form);
        }
        for (const [qEnd, r] of extractInstantSeries('us-gaap', 'LongTermDebt', 'USD')) {
          ensureQ(qEnd).longTermDebtUsd = r.val;
        }
        for (const [qEnd, r] of extractInstantSeries(
          'us-gaap',
          'ConvertibleLongTermNotesPayable',
          'USD',
        )) {
          ensureQ(qEnd).convertibleDebtUsd = r.val;
        }
        // Preferred stock: sum TemporaryEquityCarryingAmountAttributableToParent + PreferredStockValue when distinct
        const tempEq = extractInstantSeries(
          'us-gaap',
          'TemporaryEquityCarryingAmountAttributableToParent',
          'USD',
        );
        const prefEq = extractInstantSeries('us-gaap', 'PreferredStockValue', 'USD');
        const prefDates = new Set([...tempEq.keys(), ...prefEq.keys()]);
        for (const qEnd of prefDates) {
          const v1 = tempEq.get(qEnd)?.val ?? 0;
          const v2 = prefEq.get(qEnd)?.val ?? 0;
          if (tempEq.has(qEnd) || prefEq.has(qEnd)) {
            ensureQ(qEnd).preferredStockUsd = v1 + v2;
          }
        }

        for (const [qEnd, r] of extractInstantSeries(
          'us-gaap',
          'CommonStockSharesOutstanding',
          'shares',
        )) {
          ensureQ(qEnd).sharesOutstanding = r.val;
        }
        for (const [qEnd, r] of extractInstantSeries(
          'dei',
          'EntityCommonStockSharesOutstanding',
          'shares',
        )) {
          const q = ensureQ(qEnd);
          if (q.sharesOutstanding === null) q.sharesOutstanding = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'WeightedAverageNumberOfSharesOutstandingBasic',
        )) {
          const q = ensureQ(qEnd);
          if (q.sharesOutstanding === null) q.sharesOutstanding = r.val;
        }

        // Single-quarter flows where available
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'ProceedsFromIssuanceOfCommonStock',
        )) {
          ensureQ(qEnd).equityProceedsUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'ProceedsFromConvertibleDebt',
        )) {
          ensureQ(qEnd).convertibleProceedsUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'ProceedsFromIssuanceOfPreferredStockAndPreferenceStock',
        )) {
          ensureQ(qEnd).preferredProceedsUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow('us-gaap', 'InterestExpenseDebt')) {
          ensureQ(qEnd).interestExpenseUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow('us-gaap', 'InterestExpense')) {
          const q = ensureQ(qEnd);
          if (q.interestExpenseUsd === null) q.interestExpenseUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'DividendsPreferredStockCash',
        )) {
          ensureQ(qEnd).preferredDividendUsd = r.val;
        }
        for (const [qEnd, r] of extractSingleQuarterFlow(
          'us-gaap',
          'PreferredStockDividendsIncomeStatementImpact',
        )) {
          const q = ensureQ(qEnd);
          if (q.preferredDividendUsd === null) q.preferredDividendUsd = r.val;
        }

        // Extract latest debt maturity ladder from SEC XBRL
        const maturityTags: Array<{ tag: string; label: string }> = [
          {
            tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths',
            label: '1년 이내',
          },
          { tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo', label: '2년차' },
          { tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree', label: '3년차' },
          { tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour', label: '4년차' },
          { tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive', label: '5년차' },
          { tag: 'LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive', label: '5년 이후' },
        ];
        const debtMaturities: DatDebtMaturityBucket[] = [];
        for (const mt of maturityTags) {
          const series = extractInstantSeries('us-gaap', mt.tag, 'USD');
          const sortedDates = [...series.keys()].sort();
          const lastDate = sortedDates[sortedDates.length - 1];
          if (lastDate) {
            const val = series.get(lastDate)?.val ?? 0;
            if (val > 0) {
              debtMaturities.push({ label: mt.label, amountUsd: val });
            }
          }
        }

        return {
          entityName: json.entityName ?? null,
          latestForm,
          latestFiledDate,
          quarters,
          debtMaturities,
        };
      },
      forceRefresh,
    );
  }

  public async getDashboard(forceRefresh = false): Promise<DatDashboardResponse> {
    const symbols = [...DAT_COMPANY_REGISTRY.map((c) => c.yahooSymbol), 'JPY=X'];

    const [btcSpotRes, btcHistRes, cgRes, quotesRes, jpyChartRes] = await Promise.allSettled([
      this.adapters.getBtcSpotUsd(),
      this.adapters.getBtcDailyHistory(),
      this.getCoinGeckoTreasury(forceRefresh),
      this.getYahooQuotes(symbols, forceRefresh),
      this.getYahooChart('JPY=X', '2y', forceRefresh),
    ]);

    const btcDaily = btcHistRes.status === 'fulfilled' ? btcHistRes.value : [];
    const btcDailyMap = new Map<string, number>();
    for (const pt of btcDaily) {
      btcDailyMap.set(pt.date, pt.priceUsd);
    }

    const cgData = cgRes.status === 'fulfilled' ? cgRes.value.value : null;
    const cgFetchedAt = cgRes.status === 'fulfilled' ? cgRes.value.fetchedAt : null;

    const btcSpotUsd =
      btcSpotRes.status === 'fulfilled' && btcSpotRes.value > 0
        ? btcSpotRes.value
        : btcDaily[btcDaily.length - 1]?.priceUsd ??
          (cgData && cgData.total_holdings > 0
            ? cgData.total_value_usd / cgData.total_holdings
            : 0);

    const quotes = quotesRes.status === 'fulfilled' ? quotesRes.value.value : new Map();
    const quotesFetchedAt = quotesRes.status === 'fulfilled' ? quotesRes.value.fetchedAt : null;

    const jpyQuote = quotes.get('JPY=X');
    const jpyChart = jpyChartRes.status === 'fulfilled' ? jpyChartRes.value.value : null;
    const jpyPerUsd =
      jpyQuote?.regularMarketPrice && jpyQuote.regularMarketPrice > 0
        ? jpyQuote.regularMarketPrice
        : jpyChart?.regularMarketPrice ?? null;

    const jpyByDate = new Map<string, number>();
    if (jpyChart) {
      for (const pt of jpyChart.points) {
        jpyByDate.set(pt.date, pt.close);
      }
    }

    // Fetch per-company SEC facts, Yahoo charts, and Yahoo quarterly fundamentals in parallel
    const companyRaw = await Promise.all(
      DAT_COMPANY_REGISTRY.map(async (entry) => {
        const [secRes, chartRes, tsRes] = await Promise.allSettled([
          entry.secCik
            ? this.getSecCompanyFacts(entry.secCik, forceRefresh)
            : Promise.resolve(null),
          this.getYahooChart(entry.yahooSymbol, '2y', forceRefresh),
          this.getYahooFundamentals(entry.yahooSymbol, forceRefresh),
        ]);
        return {
          entry,
          sec: secRes.status === 'fulfilled' && secRes.value ? secRes.value.value : null,
          secFetchedAt: secRes.status === 'fulfilled' && secRes.value ? secRes.value.fetchedAt : null,
          chart: chartRes.status === 'fulfilled' ? chartRes.value.value : null,
          ts: tsRes.status === 'fulfilled' ? tsRes.value.value : null,
        };
      }),
    );

    const findBtcCloseOnOrBefore = (isoDate: string): number | null => {
      const exact = btcDailyMap.get(isoDate);
      if (exact) return exact;
      for (let i = btcDaily.length - 1; i >= 0; i--) {
        if (btcDaily[i].date <= isoDate) return btcDaily[i].priceUsd;
      }
      return null;
    };

    const findJpyOnOrBefore = (isoDate: string): number | null => {
      const exact = jpyByDate.get(isoDate);
      if (exact) return exact;
      if (jpyChart) {
        for (let i = jpyChart.points.length - 1; i >= 0; i--) {
          if (jpyChart.points[i].date <= isoDate) return jpyChart.points[i].close;
        }
      }
      return jpyPerUsd;
    };

    const summaries: DatCompanySummary[] = [];
    const detailsById: Record<string, DatCompanyDetail> = {};

    for (const raw of companyRaw) {
      const { entry, sec, chart, ts } = raw;
      const fxFactor = entry.nativeCurrency === 'JPY' ? jpyPerUsd ?? 1 : 1;
      const canConvertCurrency = entry.nativeCurrency === 'USD' || (jpyPerUsd !== null && jpyPerUsd > 0);

      // Match CoinGecko treasury company record
      const cgCo =
        cgData?.companies.find(
          (c) =>
            entry.cgSymbolHints.some(
              (h) => c.symbol.toUpperCase() === h.toUpperCase(),
            ) ||
            entry.cgNameHints.some(
              (n) => c.name.toLowerCase() === n.toLowerCase(),
            ),
        ) ?? null;

      // Merge quarterly dates from SEC + Yahoo Fundamentals
      const allQuarterDates = new Set<string>();
      if (sec) {
        for (const qDate of sec.quarters.keys()) {
          if (qDate >= '2024-01-01') allQuarterDates.add(qDate);
        }
      }
      if (ts) {
        for (const m of [
          ts.totalDebt,
          ts.cash,
          ts.shares,
          ts.preferredEquity,
          ts.equityIssuance,
          ts.debtIssuance,
        ]) {
          for (const qDate of m.keys()) {
            if (qDate >= '2024-01-01') allQuarterDates.add(qDate);
          }
        }
      }

      const sortedQuarterDates = [...allQuarterDates].sort();
      const quarterlyHistory: DatQuarterlyPoint[] = [];

      let prevBtcPerK: number | null = null;
      let prevShares: number | null = null;
      let prevBtcUnits: number | null = null;

      for (const qDate of sortedQuarterDates) {
        const secQ = sec?.quarters.get(qDate) ?? null;
        const qFx = entry.nativeCurrency === 'JPY' ? findJpyOnOrBefore(qDate) ?? 1 : 1;
        const toUsd = (nativeVal: number | null | undefined): number | null => {
          if (nativeVal === null || nativeVal === undefined || !Number.isFinite(nativeVal)) {
            return null;
          }
          if (entry.nativeCurrency === 'JPY' && qFx <= 0) return null;
          return nativeVal / qFx;
        };

        const btcHoldings = secQ?.btcUnits ?? null;
        const btcCostBasisUsd = secQ?.btcCostUsd ?? null;
        const btcFairValueUsd = secQ?.btcFairValueUsd ?? null;

        const sharesOutstanding = ts?.shares.get(qDate) ?? secQ?.sharesOutstanding ?? null;
        const cashUsd = secQ?.cashUsd ?? toUsd(ts?.cash.get(qDate));
        const totalDebtUsd = toUsd(ts?.totalDebt.get(qDate)) ?? secQ?.longTermDebtUsd ?? secQ?.convertibleDebtUsd ?? null;
        const convertibleDebtUsd = secQ?.convertibleDebtUsd ?? null;
        const preferredStockUsd = secQ?.preferredStockUsd ?? toUsd(ts?.preferredEquity.get(qDate));

        const netDebtUsd =
          totalDebtUsd !== null && cashUsd !== null ? totalDebtUsd - cashUsd : null;

        const equityIssuanceUsd = toUsd(ts?.equityIssuance.get(qDate)) ?? secQ?.equityProceedsUsd ?? null;
        const debtIssuanceUsd = toUsd(ts?.debtIssuance.get(qDate)) ?? secQ?.convertibleProceedsUsd ?? null;
        const preferredIssuanceUsd = secQ?.preferredProceedsUsd ?? null;
        const interestExpenseUsd = toUsd(ts?.interestExpense.get(qDate)) ?? secQ?.interestExpenseUsd ?? null;
        const preferredDividendUsd = secQ?.preferredDividendUsd ?? null;

        const btcPerThousandShares =
          btcHoldings !== null && sharesOutstanding !== null && sharesOutstanding > 0
            ? (btcHoldings / sharesOutstanding) * 1000
            : null;

        const btcYieldQoqPct =
          btcPerThousandShares !== null && prevBtcPerK !== null && prevBtcPerK > 0
            ? ((btcPerThousandShares - prevBtcPerK) / prevBtcPerK) * 100
            : null;

        const dilutionQoqPct =
          sharesOutstanding !== null && prevShares !== null && prevShares > 0
            ? ((sharesOutstanding - prevShares) / prevShares) * 100
            : null;

        const btcNetChange =
          btcHoldings !== null && prevBtcUnits !== null ? btcHoldings - prevBtcUnits : null;

        if (btcPerThousandShares !== null) prevBtcPerK = btcPerThousandShares;
        if (sharesOutstanding !== null) prevShares = sharesOutstanding;
        if (btcHoldings !== null) prevBtcUnits = btcHoldings;

        quarterlyHistory.push({
          periodEnd: qDate,
          quarterLabel: toQuarterLabel(qDate),
          btcHoldings,
          btcCostBasisUsd,
          btcFairValueUsd,
          sharesOutstanding,
          btcPerThousandShares,
          btcYieldQoqPct,
          dilutionQoqPct,
          cashUsd,
          totalDebtUsd,
          convertibleDebtUsd,
          preferredStockUsd,
          netDebtUsd,
          equityIssuanceUsd,
          debtIssuanceUsd,
          preferredIssuanceUsd,
          interestExpenseUsd,
          preferredDividendUsd,
          btcNetChange,
          sourceNote: secQ ? 'SEC EDGAR 10-Q/10-K' : 'Yahoo Fundamentals',
        });
      }

      // Live quote & balance sheet latest
      const quote = quotes.get(entry.yahooSymbol);
      const stockPriceNative =
        quote?.regularMarketPrice && quote.regularMarketPrice > 0
          ? quote.regularMarketPrice
          : chart?.regularMarketPrice ?? null;
      const stockPriceUsd =
        stockPriceNative !== null && canConvertCurrency ? stockPriceNative / fxFactor : null;
      const stockChange1dPct =
        typeof quote?.regularMarketChangePercent === 'number'
          ? quote.regularMarketChangePercent
          : chart?.change1dPct ?? null;

      const latestQuarter = quarterlyHistory[quarterlyHistory.length - 1] ?? null;
      const sharesOutstanding =
        quote?.sharesOutstanding && quote.sharesOutstanding > 0
          ? quote.sharesOutstanding
          : latestQuarter?.sharesOutstanding ?? null;

      const marketCapNative =
        quote?.marketCap && quote.marketCap > 0
          ? quote.marketCap
          : stockPriceNative !== null && sharesOutstanding !== null
            ? stockPriceNative * sharesOutstanding
            : null;
      const marketCapUsd =
        marketCapNative !== null && canConvertCurrency ? marketCapNative / fxFactor : null;

      // Latest BTC holdings: CoinGecko public treasury primary, SEC latest CryptoAssetNumberOfUnits fallback
      const lastSecBtcQuarter = [...quarterlyHistory]
        .reverse()
        .find((q) => q.btcHoldings !== null && q.btcHoldings > 0);
      const btcHoldings =
        cgCo && cgCo.total_holdings > 0
          ? cgCo.total_holdings
          : lastSecBtcQuarter?.btcHoldings ?? null;

      const btcHoldingsSource =
        cgCo && cgCo.total_holdings > 0
          ? 'CoinGecko Public Treasury'
          : lastSecBtcQuarter
            ? `SEC ${lastSecBtcQuarter.quarterLabel}`
            : 'N/A';

      // Recent net buy since latest SEC disclosed quarter (only when exact SEC units exist)
      const recentNetBuyBtc =
        btcHoldings !== null &&
        lastSecBtcQuarter?.btcHoldings !== null &&
        lastSecBtcQuarter?.btcHoldings !== undefined
          ? btcHoldings - lastSecBtcQuarter.btcHoldings
          : null;
      const recentNetBuyLabel =
        recentNetBuyBtc !== null && lastSecBtcQuarter
          ? `${lastSecBtcQuarter.quarterLabel} 이후`
          : null;

      const btcNavUsd =
        btcHoldings !== null && btcSpotUsd > 0 ? btcHoldings * btcSpotUsd : null;

      // Total entry cost: CoinGecko entry_value_usd if > 0; else SEC CryptoAssetCost ONLY when paired with SEC CryptoAssetNumberOfUnits
      let totalEntryCostUsd: number | null = null;
      if (cgCo && cgCo.total_entry_value_usd > 0) {
        totalEntryCostUsd = cgCo.total_entry_value_usd;
      } else if (
        lastSecBtcQuarter?.btcCostBasisUsd &&
        lastSecBtcQuarter.btcCostBasisUsd > 0 &&
        lastSecBtcQuarter.btcHoldings &&
        lastSecBtcQuarter.btcHoldings > 0
      ) {
        totalEntryCostUsd = lastSecBtcQuarter.btcCostBasisUsd;
      }

      const avgEntryPriceUsd =
        totalEntryCostUsd !== null &&
        totalEntryCostUsd > 0 &&
        btcHoldings !== null &&
        btcHoldings > 0
          ? totalEntryCostUsd /
            (cgCo && cgCo.total_entry_value_usd > 0
              ? btcHoldings
              : lastSecBtcQuarter?.btcHoldings ?? btcHoldings)
          : null;

      const unrealizedPnlUsd =
        btcNavUsd !== null && totalEntryCostUsd !== null
          ? btcNavUsd - totalEntryCostUsd
          : null;
      const unrealizedPnlPct =
        unrealizedPnlUsd !== null && totalEntryCostUsd !== null && totalEntryCostUsd > 0
          ? (unrealizedPnlUsd / totalEntryCostUsd) * 100
          : null;

      const cashUsd =
        [...quarterlyHistory].reverse().find((q) => q.cashUsd !== null)?.cashUsd ?? null;
      const totalDebtUsd =
        [...quarterlyHistory].reverse().find((q) => q.totalDebtUsd !== null)?.totalDebtUsd ??
        null;
      const convertibleDebtUsd =
        [...quarterlyHistory]
          .reverse()
          .find((q) => q.convertibleDebtUsd !== null)?.convertibleDebtUsd ?? null;
      const preferredStockUsd =
        [...quarterlyHistory]
          .reverse()
          .find((q) => q.preferredStockUsd !== null)?.preferredStockUsd ?? null;

      const debtAndPreferredUsd =
        totalDebtUsd !== null || preferredStockUsd !== null
          ? (totalDebtUsd ?? 0) + (preferredStockUsd ?? 0)
          : null;
      const netDebtUsd =
        totalDebtUsd !== null && cashUsd !== null ? totalDebtUsd - cashUsd : null;

      const basicMnav =
        marketCapUsd !== null && btcNavUsd !== null && btcNavUsd > 0
          ? marketCapUsd / btcNavUsd
          : null;

      const adjustedMnav =
        marketCapUsd !== null &&
        btcNavUsd !== null &&
        btcNavUsd > 0 &&
        totalDebtUsd !== null &&
        cashUsd !== null
          ? (marketCapUsd + totalDebtUsd + (preferredStockUsd ?? 0) - cashUsd) / btcNavUsd
          : null;

      const btcPerThousandShares =
        btcHoldings !== null && sharesOutstanding !== null && sharesOutstanding > 0
          ? (btcHoldings / sharesOutstanding) * 1000
          : null;

      // Latest BTC Yield (latest period with BTC holdings & shares vs prior period with both)
      const btcShareSnapshots = quarterlyHistory.filter(
        (q) => q.btcPerThousandShares !== null && q.btcPerThousandShares > 0,
      );
      let btcYieldPct: number | null = null;
      let btcYieldLabel: string | null = null;
      if (
        btcPerThousandShares !== null &&
        lastSecBtcQuarter?.btcPerThousandShares &&
        lastSecBtcQuarter.btcPerThousandShares > 0 &&
        recentNetBuyBtc !== null &&
        Math.abs(recentNetBuyBtc) > 0.01
      ) {
        btcYieldPct =
          ((btcPerThousandShares - lastSecBtcQuarter.btcPerThousandShares) /
            lastSecBtcQuarter.btcPerThousandShares) *
          100;
        btcYieldLabel = `${lastSecBtcQuarter.quarterLabel}→현재`;
      } else if (btcShareSnapshots.length >= 2) {
        const curr = btcShareSnapshots[btcShareSnapshots.length - 1];
        const prev = btcShareSnapshots[btcShareSnapshots.length - 2];
        btcYieldPct =
          ((curr.btcPerThousandShares! - prev.btcPerThousandShares!) /
            prev.btcPerThousandShares!) *
          100;
        btcYieldLabel = `${prev.quarterLabel}→${curr.quarterLabel}`;
      }

      // Dilution over available quarterly shares window
      const shareSnapshots = quarterlyHistory.filter(
        (q) => q.sharesOutstanding !== null && q.sharesOutstanding > 0,
      );
      let dilutionPct: number | null = null;
      let dilutionLabel: string | null = null;
      if (shareSnapshots.length >= 2 && sharesOutstanding !== null) {
        const base = shareSnapshots[0];
        dilutionPct =
          ((sharesOutstanding - base.sharesOutstanding!) / base.sharesOutstanding!) * 100;
        dilutionLabel = `${base.quarterLabel}→현재`;
      }

      // Efficiency metrics across matching SEC disclosed quarters
      const effPeriodQuarters = quarterlyHistory.filter((q) => q.btcHoldings !== null);
      let efficiency: DatEfficiencyMetrics = {
        btcGrowthPct: null,
        btcYieldLatestQoqPct: btcYieldPct,
        btcYieldCumulativePct: null,
        dilutionCumulativePct: dilutionPct,
        totalCapitalRaisedUsd: null,
        btcAcquiredInPeriod: null,
        btcPerMillionRaised: null,
        capitalEfficiencyPct: null,
        btcPerThousandSharesNow: btcPerThousandShares,
        btcPerThousandSharesStart: null,
        efficiencyPeriodLabel: null,
      };

      if (effPeriodQuarters.length >= 2 && btcHoldings !== null) {
        const firstQ = effPeriodQuarters[0];
        const lastQ = effPeriodQuarters[effPeriodQuarters.length - 1];
        const btcGrowthPct =
          firstQ.btcHoldings! > 0
            ? ((btcHoldings - firstQ.btcHoldings!) / firstQ.btcHoldings!) * 100
            : null;
        const btcYieldCumulativePct =
          btcPerThousandShares !== null &&
          firstQ.btcPerThousandShares !== null &&
          firstQ.btcPerThousandShares > 0
            ? ((btcPerThousandShares - firstQ.btcPerThousandShares) /
                firstQ.btcPerThousandShares) *
              100
            : null;

        let sumRaised = 0;
        let hasRaisedData = false;
        for (const q of quarterlyHistory) {
          if (q.periodEnd <= firstQ.periodEnd) continue;
          const eq = q.equityIssuanceUsd ?? 0;
          const db = q.debtIssuanceUsd ?? 0;
          const pf = q.preferredIssuanceUsd ?? 0;
          if (
            q.equityIssuanceUsd !== null ||
            q.debtIssuanceUsd !== null ||
            q.preferredIssuanceUsd !== null
          ) {
            hasRaisedData = true;
            sumRaised += Math.max(0, eq) + Math.max(0, db) + Math.max(0, pf);
          }
        }

        const btcAcquired = lastQ.btcHoldings! - firstQ.btcHoldings!;
        const costIncrease =
          lastQ.btcCostBasisUsd !== null && firstQ.btcCostBasisUsd !== null
            ? lastQ.btcCostBasisUsd - firstQ.btcCostBasisUsd
            : null;

        efficiency = {
          btcGrowthPct,
          btcYieldLatestQoqPct: btcYieldPct,
          btcYieldCumulativePct,
          dilutionCumulativePct: dilutionPct,
          totalCapitalRaisedUsd: hasRaisedData && sumRaised > 0 ? sumRaised : null,
          btcAcquiredInPeriod: btcAcquired > 0 ? btcAcquired : null,
          btcPerMillionRaised:
            hasRaisedData && sumRaised > 0 && btcAcquired > 0
              ? btcAcquired / (sumRaised / 1_000_000)
              : null,
          capitalEfficiencyPct:
            hasRaisedData && sumRaised > 0 && costIncrease !== null && costIncrease > 0
              ? (costIncrease / sumRaised) * 100
              : null,
          btcPerThousandSharesNow: btcPerThousandShares,
          btcPerThousandSharesStart: firstQ.btcPerThousandShares,
          efficiencyPeriodLabel: `${firstQ.quarterLabel}→현재`,
        };
      }

      // Daily Valuation & Regime Series (historical mNAV & BTC vs Stock)
      const dailySeries: DatDailyValuationPoint[] = [];
      if (chart && chart.points.length > 0) {
        let btcPeakSoFar = 0;
        const chartPts = chart.points;

        const lookupQuarterForDate = (d: string) => {
          let matched: DatQuarterlyPoint | null = null;
          for (const q of quarterlyHistory) {
            if (q.periodEnd <= d) matched = q;
            else break;
          }
          return matched ?? quarterlyHistory[0] ?? null;
        };

        for (const pt of chartPts) {
          const btcClose = findBtcCloseOnOrBefore(pt.date);
          if (!btcClose || btcClose <= 0) continue;
          if (btcClose > btcPeakSoFar) btcPeakSoFar = btcClose;
          const btcRegime: 'bull' | 'bear' =
            btcClose >= btcPeakSoFar * 0.8 ? 'bull' : 'bear';

          const dayFx = entry.nativeCurrency === 'JPY' ? findJpyOnOrBefore(pt.date) : 1;
          if (!dayFx || dayFx <= 0) continue;
          const priceUsd = pt.close / dayFx;

          const refQ = lookupQuarterForDate(pt.date);
          const dayShares = refQ?.sharesOutstanding ?? sharesOutstanding;
          const dayMarketCapUsd =
            dayShares !== null && dayShares > 0 ? priceUsd * dayShares : null;
          const dayBtcUnits = refQ?.btcHoldings ?? null;
          const dayBtcNavUsd =
            dayBtcUnits !== null && dayBtcUnits > 0 ? dayBtcUnits * btcClose : null;
          const dayBasicMnav =
            dayMarketCapUsd !== null && dayBtcNavUsd !== null && dayBtcNavUsd > 0
              ? dayMarketCapUsd / dayBtcNavUsd
              : null;
          const dayAdjMnav =
            dayMarketCapUsd !== null &&
            dayBtcNavUsd !== null &&
            dayBtcNavUsd > 0 &&
            refQ?.totalDebtUsd !== null &&
            refQ?.cashUsd !== null &&
            refQ !== null
              ? (dayMarketCapUsd +
                  refQ.totalDebtUsd +
                  (refQ.preferredStockUsd ?? 0) -
                  refQ.cashUsd) /
                dayBtcNavUsd
              : null;

          dailySeries.push({
            date: pt.date,
            stockPriceUsd: priceUsd,
            stockPriceNative: pt.close,
            btcPriceUsd: btcClose,
            marketCapUsd: dayMarketCapUsd,
            btcHoldingsEst: dayBtcUnits,
            btcNavUsd: dayBtcNavUsd,
            basicMnav: dayBasicMnav,
            adjustedMnav: dayAdjMnav,
            btcRegime,
          });
        }
      }

      // Compute Bull vs Bear regime average mNAV
      const bullMnavs = dailySeries
        .filter((d) => d.btcRegime === 'bull' && d.basicMnav !== null)
        .map((d) => d.basicMnav!);
      const bearMnavs = dailySeries
        .filter((d) => d.btcRegime === 'bear' && d.basicMnav !== null)
        .map((d) => d.basicMnav!);
      const bullAvgMnav =
        bullMnavs.length > 0
          ? bullMnavs.reduce((a, b) => a + b, 0) / bullMnavs.length
          : null;
      const bearAvgMnav =
        bearMnavs.length > 0
          ? bearMnavs.reduce((a, b) => a + b, 0) / bearMnavs.length
          : null;

      const regimeStats: DatRegimePremiumStats = {
        bullAvgMnav,
        bearAvgMnav,
        bullDays: bullMnavs.length,
        bearDays: bearMnavs.length,
        premiumDeltaPct:
          bullAvgMnav !== null && bearAvgMnav !== null && bearAvgMnav > 0
            ? ((bullAvgMnav - bearAvgMnav) / bearAvgMnav) * 100
            : null,
      };

      // Stress Scenarios on BTC price drop
      const netObligationsUsd =
        (totalDebtUsd ?? 0) + (preferredStockUsd ?? 0) - (cashUsd ?? 0);
      const stressScenarios: DatStressScenario[] =
        btcHoldings !== null && btcHoldings > 0 && btcSpotUsd > 0 && totalDebtUsd !== null
          ? [0, -20, -40, -60, -75].map((shockPct) => {
              const shockedPrice = btcSpotUsd * (1 + shockPct / 100);
              const nav = btcHoldings * shockedPrice;
              const ltv = nav > 0 ? (Math.max(0, netObligationsUsd) / nav) * 100 : null;
              const coverage =
                netObligationsUsd > 0 ? nav / netObligationsUsd : null;
              return {
                shockPct,
                shockedBtcPriceUsd: shockedPrice,
                btcNavUsd: nav,
                netDebtAndPrefUsd: netObligationsUsd,
                ltvPct: ltv,
                btcCoverageRatio: coverage,
                impliedEquityBufferUsd: nav - netObligationsUsd,
              };
            })
          : [];

      const debtToBtcNavPct =
        debtAndPreferredUsd !== null && btcNavUsd !== null && btcNavUsd > 0
          ? (debtAndPreferredUsd / btcNavUsd) * 100
          : null;

      const breakEvenBtcPriceUsd =
        btcHoldings !== null &&
        btcHoldings > 0 &&
        totalDebtUsd !== null &&
        netObligationsUsd > 0
          ? netObligationsUsd / btcHoldings
          : null;

      const latestInterest =
        [...quarterlyHistory]
          .reverse()
          .find((q) => q.interestExpenseUsd !== null)?.interestExpenseUsd ?? null;
      const latestPrefDiv =
        [...quarterlyHistory]
          .reverse()
          .find((q) => q.preferredDividendUsd !== null)?.preferredDividendUsd ?? null;

      summaries.push({
        id: entry.id,
        ticker: entry.ticker,
        yahooSymbol: entry.yahooSymbol,
        name: entry.name,
        shortName: entry.shortName,
        exchange: entry.exchange,
        country: entry.country,
        nativeCurrency: entry.nativeCurrency,
        businessModel: entry.businessModel,
        btcHoldings,
        btcHoldingsSource,
        pctOf21mSupply:
          btcHoldings !== null ? (btcHoldings / 21_000_000) * 100 : cgCo?.percentage_of_total_supply ?? null,
        btcValuationUsd: btcNavUsd,
        totalEntryCostUsd,
        avgEntryPriceUsd,
        unrealizedPnlUsd,
        unrealizedPnlPct,
        recentNetBuyBtc,
        recentNetBuyLabel,
        stockPriceNative,
        stockPriceUsd,
        stockChange1dPct,
        sharesOutstanding,
        marketCapUsd,
        btcNavUsd,
        basicMnav,
        adjustedMnav,
        btcPerThousandShares,
        btcYieldPct,
        btcYieldLabel,
        dilutionPct,
        dilutionLabel,
        cashUsd,
        totalDebtUsd,
        convertibleDebtUsd,
        preferredStockUsd,
        debtAndPreferredUsd,
        netDebtUsd,
        latestQuarterInterestUsd: latestInterest,
        latestQuarterPrefDivUsd: latestPrefDiv,
        debtToBtcNavPct,
        breakEvenBtcPriceUsd,
        latestFilingDate: sec?.latestFiledDate ?? latestQuarter?.periodEnd ?? null,
        efficiency,
      });

      detailsById[entry.id] = {
        id: entry.id,
        quarterlyHistory,
        dailySeries,
        debtMaturities: sec?.debtMaturities ?? [],
        regimeStats,
        stressScenarios,
        secEntityName: sec?.entityName ?? null,
        secLatestForm: sec?.latestForm ?? null,
        secLatestFiledDate: sec?.latestFiledDate ?? null,
      };
    }

    // Build Market Overview Aggregate Quarterly Holdings & Net Flow (strictly from SEC-disclosed BTC units)
    const aggQuarterSet = new Set<string>();
    for (const det of Object.values(detailsById)) {
      for (const q of det.quarterlyHistory) {
        if (q.btcHoldings !== null && q.periodEnd >= '2024-09-30') {
          aggQuarterSet.add(q.periodEnd);
        }
      }
    }
    const aggQuarterDates = [...aggQuarterSet].sort();
    const aggregateQuarterlySeries: DatAggregateFlowPoint[] = [];
    let prevAggTotal: number | null = null;
    for (const qDate of aggQuarterDates) {
      let sum = 0;
      let count = 0;
      for (const det of Object.values(detailsById)) {
        const match = det.quarterlyHistory.find((q) => q.periodEnd === qDate);
        if (match && match.btcHoldings !== null) {
          sum += match.btcHoldings;
          count += 1;
        }
      }
      if (count === 0) continue;
      const netFlow = prevAggTotal !== null ? sum - prevAggTotal : null;
      prevAggTotal = sum;
      aggregateQuarterlySeries.push({
        periodEnd: qDate,
        quarterLabel: toQuarterLabel(qDate),
        trackedTotalBtc: sum,
        trackedNetFlowBtc: netFlow,
        btcPriceAtQuarterEnd: findBtcCloseOnOrBefore(qDate),
        disclosedCompaniesCount: count,
      });
    }

    // Append current live focus-group disclosed total if higher/changed vs latest quarter
    const secDisclosedLiveSum = Object.keys(detailsById).reduce((acc, id) => {
      const det = detailsById[id];
      const hasQuarterlyBtc = det.quarterlyHistory.some((q) => q.btcHoldings !== null);
      if (!hasQuarterlyBtc) return acc;
      const sumEntry = summaries.find((s) => s.id === id);
      return acc + (sumEntry?.btcHoldings ?? 0);
    }, 0);
    if (aggregateQuarterlySeries.length > 0 && secDisclosedLiveSum > 0) {
      const lastPt = aggregateQuarterlySeries[aggregateQuarterlySeries.length - 1];
      const netSinceLastQ = secDisclosedLiveSum - lastPt.trackedTotalBtc;
      aggregateQuarterlySeries.push({
        periodEnd: new Date().toISOString().slice(0, 10),
        quarterLabel: '현재(Live)',
        trackedTotalBtc: secDisclosedLiveSum,
        trackedNetFlowBtc: netSinceLastQ,
        btcPriceAtQuarterEnd: btcSpotUsd,
        disclosedCompaniesCount: lastPt.disclosedCompaniesCount,
      });
    }

    const globalTotal = cgData?.total_holdings ?? null;
    const topHolders: DatPeerHolding[] = (cgData?.companies ?? [])
      .slice(0, 15)
      .map((co, idx) => ({
        rank: idx + 1,
        name: co.name,
        symbol: co.symbol,
        country: co.country,
        btcHoldings: co.total_holdings,
        entryValueUsd: co.total_entry_value_usd > 0 ? co.total_entry_value_usd : null,
        currentValueUsd:
          btcSpotUsd > 0 ? co.total_holdings * btcSpotUsd : co.total_current_value_usd,
        pctOfTotalSupply: co.percentage_of_total_supply ?? null,
        shareOfCorporateBtcPct:
          globalTotal && globalTotal > 0 ? (co.total_holdings / globalTotal) * 100 : 0,
      }));

    const focusGroupBtcTotal = summaries.reduce((acc, s) => acc + (s.btcHoldings ?? 0), 0);
    const focusGroupBtcValueUsd = summaries.reduce(
      (acc, s) => acc + (s.btcValuationUsd ?? 0),
      0,
    );
    const focusRecentNetList = summaries
      .map((s) => s.recentNetBuyBtc)
      .filter((v): v is number => v !== null);
    const focusGroupRecentNetBuyBtc =
      focusRecentNetList.length > 0
        ? focusRecentNetList.reduce((a, b) => a + b, 0)
        : null;

    const marketOverview: DatMarketOverview = {
      globalCorporateBtcTotal: globalTotal,
      globalCorporateBtcValueUsd:
        globalTotal !== null && btcSpotUsd > 0
          ? globalTotal * btcSpotUsd
          : cgData?.total_value_usd ?? null,
      globalCorporateSupplyPct: cgData?.market_cap_dominance ?? null,
      globalCorporateCompanyCount: cgData?.companies.length ?? null,
      focusGroupBtcTotal,
      focusGroupBtcValueUsd,
      focusGroupCompanyCount: summaries.length,
      focusGroupRecentNetBuyBtc,
      aggregateQuarterlySeries,
      topHolders,
    };

    const provenance: DatProvenanceSource[] = [
      {
        name: 'CoinGecko Public Treasury API',
        cadence: '30분 캐시',
        fetchedAt: cgFetchedAt,
        status: cgData ? 'ok' : 'unavailable',
        note: '글로벌 상장사 BTC 보유량·매입원가',
      },
      {
        name: 'SEC EDGAR XBRL (10-Q / 10-K)',
        cadence: '6시간 캐시',
        fetchedAt: companyRaw.find((r) => r.secFetchedAt)?.secFetchedAt ?? null,
        status: companyRaw.some((r) => r.sec !== null) ? 'ok' : 'unavailable',
        note: 'MSTR·MARA·XXI 분기 보유량, 부채·만기, 우선주, 발행주식수',
      },
      {
        name: 'Yahoo Finance Equity & FX',
        cadence: '주가 5분 / 차트 30분',
        fetchedAt: quotesFetchedAt,
        status: quotes.size > 0 ? 'ok' : 'partial',
        note: 'MSTR·3350.T·MARA·XXI 시가총액, 주가, JPY=X 환율, 재무제표',
      },
      {
        name: 'Coin Metrics + Deribit Spot (내부 재사용)',
        cadence: '실시간 현물 / 일별 종가',
        fetchedAt: new Date().toISOString(),
        status: btcSpotUsd > 0 ? 'ok' : 'unavailable',
        note: 'BTC 실시간 현물 및 일봉 시계열',
      },
    ];

    return {
      fetchedAt: new Date().toISOString(),
      btcSpotUsd,
      btcDailyCount: btcDaily.length,
      jpyPerUsd,
      marketOverview,
      companies: summaries,
      detailsById,
      provenance,
    };
  }
}
