import {
  addCalendarMonthsUtc,
  enumerateUtcDates,
  parseUtcIsoDate,
} from '../../../quant/realTest/halvingSchedule';
import {
  priceEuropeanPutBlackScholes,
  PUT_DIVIDEND_YIELD,
  PUT_RISK_FREE_RATE,
  PUT_TENOR_YEARS,
  runPutOptionStrategy,
} from '../../../quant/realTest/putOptionStrategy';
import { runSpotDcaStrategy } from '../../../quant/realTest/spotDcaStrategy';
import type { HalvingEvent, HistoricalPricePoint } from '../../../types/longTerm';
import type {
  DailyPriceRow,
  HalvingSchedule,
  PutOptionCycleResult,
  SpotDcaCycleResult,
} from '../../../types/realTest';
import { daysSinceGenesisFromIso } from '../../../utils/longTermAnalytics';

export type GuidePhaseId = 'bull' | 'bear' | 'post';

export interface GuidePhaseMetrics {
  id: GuidePhaseId;
  label: string;
  periodLabel: string;
  startDate: string;
  endDate: string;
  actualEndDate: string;
  startDays: number;
  endDays: number;
  startPrice: number | null;
  endPrice: number | null;
  returnPct: number | null;
  highPrice: number | null;
  highDate: string | null;
  lowPrice: number | null;
  lowDate: string | null;
  mddPct: number | null;
  dayCount: number;
  isIncomplete: boolean;
  hasData: boolean;
}

export function fmtUsdCompact(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(2)}M`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function fmtSignedUsd(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${fmtUsdCompact(value, digits)}`;
}

export function fmtPct(value: number | null | undefined, signed = true, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function fmtBtc(value: number | null | undefined, digits = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)} BTC`;
}

export function computeCyclePhaseMetrics(
  priceHistory: readonly HistoricalPricePoint[],
  halving: HalvingEvent,
  nextHalvingDate: string | null,
  latestDataDate: string,
): GuidePhaseMetrics[] {
  const bullEndDate = addCalendarMonthsUtc(halving.date, 18);
  const bearEndDate = addCalendarMonthsUtc(halving.date, 30);
  const defaultCycleEnd = addCalendarMonthsUtc(halving.date, 48);
  const postEndDate =
    nextHalvingDate && nextHalvingDate > bearEndDate ? nextHalvingDate : defaultCycleEnd;

  const specs: Array<{
    id: GuidePhaseId;
    label: string;
    periodLabel: string;
    startDate: string;
    endDate: string;
  }> = [
    {
      id: 'bull',
      label: '상승 구간',
      periodLabel: '0~18개월',
      startDate: halving.date,
      endDate: bullEndDate,
    },
    {
      id: 'bear',
      label: '하락 구간',
      periodLabel: '18~30개월',
      startDate: bullEndDate,
      endDate: bearEndDate,
    },
    {
      id: 'post',
      label: '상승전환 구간',
      periodLabel: '30~48개월',
      startDate: bearEndDate,
      endDate: postEndDate,
    },
  ];

  return specs.map((spec) => {
    const startDays = daysSinceGenesisFromIso(spec.startDate);
    const endDays = daysSinceGenesisFromIso(spec.endDate);

    if (latestDataDate < spec.startDate) {
      return {
        ...spec,
        actualEndDate: spec.endDate,
        startDays,
        endDays,
        startPrice: null,
        endPrice: null,
        returnPct: null,
        highPrice: null,
        highDate: null,
        lowPrice: null,
        lowDate: null,
        mddPct: null,
        dayCount: 0,
        isIncomplete: true,
        hasData: false,
      };
    }

    const effectiveEnd = latestDataDate < spec.endDate ? latestDataDate : spec.endDate;
    const rows = priceHistory.filter(
      (pt) => pt.date >= spec.startDate && pt.date <= effectiveEnd && pt.close > 0,
    );

    if (rows.length === 0) {
      return {
        ...spec,
        actualEndDate: effectiveEnd,
        startDays,
        endDays,
        startPrice: null,
        endPrice: null,
        returnPct: null,
        highPrice: null,
        highDate: null,
        lowPrice: null,
        lowDate: null,
        mddPct: null,
        dayCount: 0,
        isIncomplete: latestDataDate < spec.endDate,
        hasData: false,
      };
    }

    const startPrice = rows[0].close;
    const endPrice = rows[rows.length - 1].close;
    const returnPct = startPrice > 0 ? ((endPrice - startPrice) / startPrice) * 100 : null;

    let highPrice = rows[0].close;
    let highDate = rows[0].date;
    let lowPrice = rows[0].close;
    let lowDate = rows[0].date;
    let runningPeak = rows[0].close;
    let maxDrawdown = 0;

    for (const pt of rows) {
      if (pt.close > highPrice) {
        highPrice = pt.close;
        highDate = pt.date;
      }
      if (pt.close < lowPrice) {
        lowPrice = pt.close;
        lowDate = pt.date;
      }
      if (pt.close > runningPeak) {
        runningPeak = pt.close;
      }
      if (runningPeak > 0) {
        const dd = ((pt.close - runningPeak) / runningPeak) * 100;
        if (dd < maxDrawdown) {
          maxDrawdown = dd;
        }
      }
    }

    return {
      ...spec,
      actualEndDate: rows[rows.length - 1].date,
      startDays,
      endDays,
      startPrice,
      endPrice,
      returnPct,
      highPrice,
      highDate,
      lowPrice,
      lowDate,
      mddPct: maxDrawdown,
      dayCount: rows.length,
      isIncomplete: latestDataDate < spec.endDate,
      hasData: true,
    };
  });
}

export interface AlignedCyclePoint {
  monthsElapsed: number;
  date: string;
  priceUsd: number;
  normalizedPrice: number; // halving day = 100
  returnPct: number;
}

export interface AlignedHalvingCycleSeries {
  epoch: number;
  label: string;
  halvingDate: string;
  halvingPriceUsd: number;
  isIncomplete: boolean;
  colorKey: 'blue' | 'green' | 'gold' | 'purple';
  points: AlignedCyclePoint[];
}

const ALIGNED_CYCLE_COLORS: Record<number, 'blue' | 'green' | 'gold' | 'purple'> = {
  1: 'blue',
  2: 'green',
  3: 'gold',
  4: 'purple',
};

export function buildAlignedHalvingCycles(
  priceHistory: readonly HistoricalPricePoint[],
  halvings: readonly HalvingEvent[],
): AlignedHalvingCycleSeries[] {
  const actualHalvings = halvings.filter((h) => !h.isProjected);
  const priceMap = new Map<string, number>();
  for (const pt of priceHistory) {
    if (pt.close > 0) priceMap.set(pt.date, pt.close);
  }

  return actualHalvings
    .map((h, idx) => {
      const halvingMs = parseUtcIsoDate(h.date).getTime();
      const nextActual = actualHalvings[idx + 1];
      const maxWindowEnd = addCalendarMonthsUtc(h.date, 48);
      const cycleEndIso =
        nextActual && nextActual.date < maxWindowEnd ? nextActual.date : maxWindowEnd;

      // Find halving day price or closest next day price
      let basePrice = priceMap.get(h.date) ?? null;
      if (basePrice === null) {
        const firstInCycle = priceHistory.find((pt) => pt.date >= h.date && pt.close > 0);
        basePrice = firstInCycle?.close ?? null;
      }
      if (basePrice === null || basePrice <= 0) return null;

      const rawRows = priceHistory.filter(
        (pt) => pt.date >= h.date && pt.date <= cycleEndIso && pt.close > 0,
      );
      if (rawRows.length === 0) return null;

      // Downsample slightly (every 3 days + exact endpoints) for crisp aligned rendering
      const points: AlignedCyclePoint[] = [];
      for (let i = 0; i < rawRows.length; i++) {
        if (i !== 0 && i !== rawRows.length - 1 && i % 3 !== 0) continue;
        const pt = rawRows[i];
        const ptMs = parseUtcIsoDate(pt.date).getTime();
        const monthsElapsed = Math.max(
          0,
          (ptMs - halvingMs) / (86_400_000 * 30.4375),
        );
        const normalizedPrice = (pt.close / basePrice) * 100;
        points.push({
          monthsElapsed,
          date: pt.date,
          priceUsd: pt.close,
          normalizedPrice,
          returnPct: normalizedPrice - 100,
        });
      }

      const lastRealDate = priceHistory[priceHistory.length - 1]?.date ?? '';
      const isIncomplete = Boolean(h.isCurrentEpoch) || lastRealDate < maxWindowEnd;

      return {
        epoch: h.epoch,
        label: `${h.epoch}차 (${h.date.slice(0, 4)})`,
        halvingDate: h.date,
        halvingPriceUsd: basePrice,
        isIncomplete,
        colorKey: ALIGNED_CYCLE_COLORS[h.epoch] ?? 'white',
        points,
      };
    })
    .filter((item): item is AlignedHalvingCycleSeries => item !== null);
}

/**
 * Computes Spot DCA reusing `runSpotDcaStrategy` from `src/quant/realTest/spotDcaStrategy.ts`
 * with configurable start/end month offsets and daily investment amount.
 */
export function evaluateGuideDcaStrategy(params: {
  baseSchedule: HalvingSchedule;
  priceHistory: readonly HistoricalPricePoint[];
  liveSpotUsd: number | null;
  dailyUsd: number;
  startMonthOffset: number;
  endMonthOffset: number;
  feeRatePct: number;
}): {
  effectiveSchedule: HalvingSchedule;
  result: SpotDcaCycleResult;
  dailyRows: DailyPriceRow[];
  priceByDate: Map<string, number>;
  latestDataDate: string;
} {
  const {
    baseSchedule,
    priceHistory,
    liveSpotUsd,
    dailyUsd,
    startMonthOffset,
    endMonthOffset,
    feeRatePct,
  } = params;

  const dailyRows: DailyPriceRow[] = priceHistory
    .filter((r) => r.date >= '2015-01-01' && r.close > 0)
    .map((r) => ({ date: r.date, priceUsd: r.close }));

  const priceByDate = new Map<string, number>();
  for (const r of dailyRows) {
    priceByDate.set(r.date, r.priceUsd);
  }
  const latestDataDate = dailyRows[dailyRows.length - 1]?.date ?? '';

  const dcaStartDate = addCalendarMonthsUtc(baseSchedule.halvingDate, startMonthOffset);
  const dcaEndExclusiveDate = addCalendarMonthsUtc(baseSchedule.halvingDate, endMonthOffset);
  const scheduledDates = enumerateUtcDates(dcaStartDate, dcaEndExclusiveDate);
  const totalScheduledDays = scheduledDates.length;
  const dcaLastScheduledBuyDate =
    scheduledDates[scheduledDates.length - 1] ?? dcaStartDate;

  const effectiveSchedule: HalvingSchedule = {
    ...baseSchedule,
    dcaStartDate,
    dcaEndExclusiveDate,
    dcaLastScheduledBuyDate,
    totalScheduledDays,
  };

  // Match default $100,000 exact budget when dailyUsd matches 100000 / baseSchedule.totalScheduledDays
  const totalBudgetUsd = Math.max(100, dailyUsd * Math.max(1, totalScheduledDays));
  const result = runSpotDcaStrategy(
    effectiveSchedule,
    priceByDate,
    latestDataDate,
    liveSpotUsd,
    totalBudgetUsd,
    feeRatePct,
  );

  return {
    effectiveSchedule,
    result,
    dailyRows,
    priceByDate,
    latestDataDate,
  };
}

export interface HedgeTimelinePoint {
  date: string;
  btcPriceUsd: number;
  btcOnlyValueUsd: number;
  putMarketValueUsd: number;
  hedgedTotalValueUsd: number;
}

export interface PutHedgeComparisonSummary {
  putOption: PutOptionCycleResult;
  timeline: HedgeTimelinePoint[];
  btcOnlyMddPct: number | null;
  hedgedMddPct: number | null;
  entryBtcValueUsd: number | null;
  expiryBtcValueUsd: number | null;
  expiryHedgedValueUsd: number | null;
  hedgedNetAfterPremiumUsd: number | null;
}

function computeSeriesMddPct(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  let peak = values[0];
  let maxDd = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    if (peak > 0) {
      const dd = ((v - peak) / peak) * 100;
      if (dd < maxDd) maxDd = dd;
    }
  }
  return maxDd;
}

/**
 * Reuses existing `runPutOptionStrategy` and `priceEuropeanPutBlackScholes`
 * to compare Portfolio A (BTC Only) vs Portfolio B (BTC + 5-Strike Put Portfolio)
 * over the exact 1-year option horizon [entryDate, expiryDate].
 */
export function buildPutHedgeComparison(params: {
  schedule: HalvingSchedule;
  dailyRows: readonly DailyPriceRow[];
  priceByDate: ReadonlyMap<string, number>;
  latestDataDate: string;
  btcQty: number;
}): PutHedgeComparisonSummary {
  const { schedule, dailyRows, priceByDate, latestDataDate, btcQty } = params;
  const putOption = runPutOptionStrategy(
    schedule,
    dailyRows,
    priceByDate,
    latestDataDate,
    btcQty,
  );

  if (
    putOption.status === 'not_entered' ||
    putOption.entrySpotUsd === null ||
    putOption.ivAnnualized === null ||
    putOption.strikes.length === 0
  ) {
    return {
      putOption,
      timeline: [],
      btcOnlyMddPct: null,
      hedgedMddPct: null,
      entryBtcValueUsd: null,
      expiryBtcValueUsd: null,
      expiryHedgedValueUsd: null,
      hedgedNetAfterPremiumUsd: null,
    };
  }

  const entryMs = parseUtcIsoDate(putOption.entryDate).getTime();
  const expiryMs = parseUtcIsoDate(putOption.expiryDate).getTime();
  const totalMs = Math.max(86_400_000, expiryMs - entryMs);
  const windowEnd = latestDataDate < putOption.expiryDate ? latestDataDate : putOption.expiryDate;
  const windowRows = dailyRows.filter(
    (r) => r.date >= putOption.entryDate && r.date <= windowEnd,
  );

  const totalPremium = putOption.totalPremiumUsd ?? 0;
  const iv = putOption.ivAnnualized;

  const timeline: HedgeTimelinePoint[] = windowRows.map((row) => {
    const rowMs = parseUtcIsoDate(row.date).getTime();
    const remainingT = Math.max(0, (expiryMs - rowMs) / totalMs) * PUT_TENOR_YEARS;
    let putMarketValueUsd = 0;

    for (const strike of putOption.strikes) {
      const unitValue =
        remainingT <= 0
          ? Math.max(strike.strikePriceUsd - row.priceUsd, 0)
          : priceEuropeanPutBlackScholes(
              row.priceUsd,
              strike.strikePriceUsd,
              remainingT,
              PUT_RISK_FREE_RATE,
              PUT_DIVIDEND_YIELD,
              iv,
            );
      putMarketValueUsd += unitValue * strike.contractQtyBtc;
    }

    const btcOnlyValueUsd = btcQty * row.priceUsd;
    const hedgedTotalValueUsd = btcOnlyValueUsd + putMarketValueUsd - totalPremium;

    return {
      date: row.date,
      btcPriceUsd: row.priceUsd,
      btcOnlyValueUsd,
      putMarketValueUsd,
      hedgedTotalValueUsd,
    };
  });

  const btcOnlyMddPct = computeSeriesMddPct(timeline.map((p) => p.btcOnlyValueUsd));
  const hedgedMddPct = computeSeriesMddPct(timeline.map((p) => p.hedgedTotalValueUsd));

  const firstPt = timeline[0] ?? null;
  const lastPt = timeline[timeline.length - 1] ?? null;

  return {
    putOption,
    timeline,
    btcOnlyMddPct,
    hedgedMddPct,
    entryBtcValueUsd: firstPt ? firstPt.btcOnlyValueUsd : null,
    expiryBtcValueUsd: lastPt ? lastPt.btcOnlyValueUsd : null,
    expiryHedgedValueUsd: lastPt ? lastPt.btcOnlyValueUsd + lastPt.putMarketValueUsd : null,
    hedgedNetAfterPremiumUsd: lastPt ? lastPt.hedgedTotalValueUsd : null,
  };
}
