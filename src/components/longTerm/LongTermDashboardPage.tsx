import React, { useMemo, useState } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import type { LongTermDataset } from '../../types/longTerm';
import { buildPowerLawSummary } from '../../utils/longTermAnalytics';
import { ThemeToggleButton } from '../layout/ThemeToggleButton';
import { PowerLawChart } from './PowerLawChart';
import { HalvingCountdownSection } from './HalvingCountdownSection';
import { MiningEconomicsSection } from './MiningEconomicsSection';

interface LongTermDashboardPageProps {
  dataset: LongTermDataset;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const LongTermDashboardPage: React.FC<LongTermDashboardPageProps> = ({
  dataset,
  onRefresh,
  isRefreshing = false,
}) => {
  const [showProvenance, setShowProvenance] = useState(false);

  const modelSummary = useMemo(
    () => buildPowerLawSummary(dataset.priceHistory),
    [dataset.priceHistory],
  );

  const lastHalving = useMemo(
    () =>
      dataset.halvings
        .filter((h) => !h.isProjected)
        .sort((a, b) => b.epoch - a.epoch)[0],
    [dataset.halvings],
  );

  const latestDataTimestamp =
    dataset.provenance.blockchain.fetchedAt ??
    dataset.provenance.priceHistory.fetchedAt ??
    dataset.currentDate;

  return (
    <div className="flex-1 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 transition-colors">
      {/* Compact Header Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-lg font-bold tracking-tight text-neutral-950 dark:text-neutral-50">
            장기투자지표
          </h1>
          <span className="text-xs font-mono-tabular text-neutral-500 dark:text-neutral-400">
            블록 #{dataset.currentBlockHeight.toLocaleString()}
          </span>
          <span className="text-xs font-mono-tabular text-neutral-400 dark:text-neutral-500">
            {dataset.priceHistory[0]?.date ?? dataset.genesisDate} ~ {dataset.currentDate} ({dataset.priceHistory.length.toLocaleString()}일)
          </span>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setShowProvenance((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
            <span>데이터 출처</span>
          </button>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 rounded border border-neutral-900 dark:border-neutral-100 bg-neutral-950 dark:bg-neutral-100 px-3 py-1.5 text-xs font-medium text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>새로고침</span>
            </button>
          )}

          <ThemeToggleButton />

          {showProvenance && (
            <div className="absolute right-0 top-full mt-2 z-30 w-80 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3.5 shadow-lg text-xs space-y-2">
              <div className="font-semibold text-neutral-950 dark:text-neutral-50 border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
                연동 데이터 출처 ({latestDataTimestamp.replace('T', ' ').slice(0, 16)} UTC)
              </div>
              <div className="space-y-1 text-[11px] text-neutral-600 dark:text-neutral-400">
                <div>
                  <strong className="text-neutral-900 dark:text-neutral-100">초장기 일봉:</strong>{' '}
                  {dataset.provenance.priceHistory.provider} ({dataset.provenance.priceHistory.cadence})
                </div>
                {dataset.provenance.liveSpot && (
                  <div>
                    <strong className="text-neutral-900 dark:text-neutral-100">실시간 현물:</strong>{' '}
                    {dataset.provenance.liveSpot.provider} ({dataset.provenance.liveSpot.cadence})
                  </div>
                )}
                <div>
                  <strong className="text-neutral-900 dark:text-neutral-100">블록 · 해시레이트:</strong>{' '}
                  {dataset.provenance.blockchain.provider} ({dataset.provenance.blockchain.cadence})
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 1. Top: Ultra-Long-Term Bitcoin Power Law Chart */}
      <PowerLawChart
        priceHistory={dataset.priceHistory}
        halvings={dataset.halvings}
        modelSummary={modelSummary}
        currentDate={dataset.currentDate}
        onRefresh={onRefresh}
        isRefreshing={isRefreshing}
      />

      {/* 2. Middle: Halving Countdown, Accumulation Zone & 4-Year Cycle Progress */}
      <HalvingCountdownSection
        halvings={dataset.halvings}
        defaultHalvingDate={lastHalving?.date ?? ''}
        currentBlockHeight={dataset.currentBlockHeight}
        nextHalvingBlock={dataset.nextHalvingBlock}
        avgBlockIntervalSec={dataset.avgBlockIntervalSec}
      />

      {/* 3. Bottom: Bitcoin Mining Economics & Network Hashrate */}
      <MiningEconomicsSection
        currentSpotPrice={dataset.currentSpotPrice}
        avgTotalRewardBtc={dataset.avgTotalRewardBtc}
        avgFeePerBlockBtc={dataset.avgFeePerBlockBtc}
        hashrateHistory={dataset.hashrateHistory}
        defaultAssumptions={dataset.defaultMiningAssumptions}
        halvings={dataset.halvings}
        historicalFeesArchiveSupported={dataset.historicalFeesArchiveSupported}
        historicalFeesArchiveReason={dataset.historicalFeesArchiveReason}
      />
    </div>
  );
};
