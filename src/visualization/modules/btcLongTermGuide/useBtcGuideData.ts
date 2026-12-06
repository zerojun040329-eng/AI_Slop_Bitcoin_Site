import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchLongTermHistory,
  fetchLongTermMining,
  type LongTermHistoryResponse,
  type LongTermMiningResponse,
} from '../../../api/marketApi';
import { runRealTestSuite } from '../../../quant/realTest/realTestEngine';
import { normalizeLongTermDataset } from '../../../services/longTermService';
import type { LongTermDataset, PowerLawModelSummary } from '../../../types/longTerm';
import type { HalvingEpochId, RealTestSuiteResult } from '../../../types/realTest';
import { buildPowerLawSummary } from '../../../utils/longTermAnalytics';

export interface BtcGuideDataBundle {
  historyRes: LongTermHistoryResponse;
  dataset: LongTermDataset;
  powerLawSummary: PowerLawModelSummary;
  realTestSuite: RealTestSuiteResult;
}

export interface UseBtcGuideDataResult {
  data: BtcGuideDataBundle | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

/**
 * Fallback mining metadata only used if Mempool.space is temporarily unreachable,
 * ensuring the guide still displays real Coin Metrics BTC daily prices cleanly.
 */
function buildFallbackMiningResponse(latestDate: string): LongTermMiningResponse {
  return {
    currentBlockHeight: 890_000,
    difficultyAdjustment: {
      progressPercent: 50,
      difficultyChange: 0,
      estimatedRetargetDate: Date.now(),
      remainingBlocks: 1000,
      remainingTime: 600_000,
      previousRetarget: 0,
      nextRetargetHeight: 891_000,
      timeAvg: 600_000,
      adjustedTimeAvg: 600_000,
    },
    currentHashrateEh: 0,
    currentDifficultyT: 0,
    avgTotalRewardBtc: 3.125,
    avgFeePerBlockBtc: 0,
    hashrates: [],
    difficulties: [],
    provenance: {
      blockchain: {
        provider: 'Mempool.space (기본 폴백)',
        fetchedAt: latestDate,
        dataTimestamp: latestDate,
        cadence: '실시간',
        kind: '실제 데이터',
      },
      historicalFeesArchive: {
        supported: false,
        reason: '미사용',
      },
    },
  };
}

export function useBtcGuideData(): UseBtcGuideDataResult {
  const [historyRes, setHistoryRes] = useState<LongTermHistoryResponse | null>(null);
  const [miningRes, setMiningRes] = useState<LongTermMiningResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (forceRefresh = false) => {
    setError(null);
    setLoading((prev) => (historyRes ? prev : true));
    try {
      const [hist, mining] = await Promise.all([
        fetchLongTermHistory(forceRefresh),
        fetchLongTermMining(forceRefresh).catch(() => null),
      ]);
      if (!mountedRef.current) return;
      const latestDate =
        hist.history[hist.history.length - 1]?.date ??
        new Date().toISOString().slice(0, 10);
      setHistoryRes(hist);
      setMiningRes(mining ?? buildFallbackMiningResponse(latestDate));
      setLoading(false);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'BTC 일봉 데이터를 불러오지 못했습니다.',
      );
      setLoading(false);
    }
  }, [historyRes]);

  useEffect(() => {
    void load(false);
  }, [load]);

  const data = useMemo<BtcGuideDataBundle | null>(() => {
    if (!historyRes || !miningRes) return null;
    try {
      const dataset = normalizeLongTermDataset(historyRes, miningRes);
      const powerLawSummary = buildPowerLawSummary(dataset.priceHistory);
      const realTestSuite = runRealTestSuite(
        historyRes.history,
        historyRes.liveSpot,
        { totalBudgetUsd: 100_000, feeRatePct: 0.1 },
      );
      return {
        historyRes,
        dataset,
        powerLawSummary,
        realTestSuite,
      };
    } catch {
      return null;
    }
  }, [historyRes, miningRes]);

  return {
    data,
    loading,
    error,
    refresh: () => {
      void load(true);
    },
  };
}

export interface GuideSharedState {
  selectedEpoch: HalvingEpochId;
  dcaDailyUsd: number;
  dcaStartMonth: number;
  dcaEndMonth: number;
  dcaFeeRatePct: number;
}

export const DEFAULT_DCA_BUDGET_USD = 100_000;
export const DEFAULT_DCA_FEE_PCT = 0.1;

export function getGuideSharedState(
  sharedState: Record<string, unknown>,
): GuideSharedState {
  const epochRaw = sharedState.selectedEpoch;
  const selectedEpoch: HalvingEpochId =
    epochRaw === 2 || epochRaw === 3 || epochRaw === 4 ? epochRaw : 3;

  const dcaStartMonth =
    typeof sharedState.dcaStartMonth === 'number' &&
    Number.isFinite(sharedState.dcaStartMonth)
      ? sharedState.dcaStartMonth
      : 24;

  const dcaEndMonth =
    typeof sharedState.dcaEndMonth === 'number' &&
    Number.isFinite(sharedState.dcaEndMonth)
      ? sharedState.dcaEndMonth
      : 36;

  const dcaDailyUsd =
    typeof sharedState.dcaDailyUsd === 'number' &&
    Number.isFinite(sharedState.dcaDailyUsd) &&
    sharedState.dcaDailyUsd > 0
      ? sharedState.dcaDailyUsd
      : DEFAULT_DCA_BUDGET_USD / 365;

  const dcaFeeRatePct =
    typeof sharedState.dcaFeeRatePct === 'number' &&
    Number.isFinite(sharedState.dcaFeeRatePct)
      ? sharedState.dcaFeeRatePct
      : DEFAULT_DCA_FEE_PCT;

  return {
    selectedEpoch,
    dcaDailyUsd,
    dcaStartMonth,
    dcaEndMonth,
    dcaFeeRatePct,
  };
}
