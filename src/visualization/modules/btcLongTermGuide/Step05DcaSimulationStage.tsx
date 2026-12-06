import React, { useEffect, useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import { addCalendarMonthsUtc, buildHalvingSchedules } from '../../../quant/realTest/halvingSchedule';
import type { HalvingEpochId } from '../../../types/realTest';
import {
  evaluateGuideDcaStrategy,
  fmtBtc,
  fmtPct,
  fmtSignedUsd,
  fmtUsdCompact,
} from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';
import {
  DEFAULT_DCA_BUDGET_USD,
  DEFAULT_DCA_FEE_PCT,
  getGuideSharedState,
} from './useBtcGuideData';

export const Step05DcaSimulationStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s5-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const state = getGuideSharedState(stageProps.sharedState);

  const [cursorFrac, setCursorFrac] = useState<number>(1);
  const [manualScrub, setManualScrub] = useState<boolean>(false);

  const schedules = useMemo(() => buildHalvingSchedules(), []);
  const activeSchedule =
    schedules.find((s) => s.epoch === state.selectedEpoch) ?? schedules[1];

  useEffect(() => {
    setManualScrub(false);
    setCursorFrac(0.05);
  }, [stageProps.playback.generation, state.selectedEpoch]);

  useEffect(() => {
    if (!stageProps.playback.playing || manualScrub || stageProps.playback.reducedMotion) {
      return;
    }
    let rafId = 0;
    let lastNow = performance.now();
    const durationMs = 7500;
    const tick = (now: number) => {
      const dt = now - lastNow;
      lastNow = now;
      setCursorFrac((prev) => {
        const next = prev + dt / durationMs;
        if (next >= 1) {
          return stageProps.playback.loop ? 0.02 : 1;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    stageProps.playback.playing,
    stageProps.playback.loop,
    stageProps.playback.reducedMotion,
    manualScrub,
  ]);

  const updateShared = (patch: Record<string, unknown>) => {
    stageProps.setSharedState((prev) => ({ ...prev, ...patch }));
  };

  const resetDefaults = () => {
    updateShared({
      dcaStartMonth: 24,
      dcaEndMonth: 36,
      dcaDailyUsd: DEFAULT_DCA_BUDGET_USD / activeSchedule.totalScheduledDays,
      dcaFeeRatePct: DEFAULT_DCA_FEE_PCT,
    });
  };

  const durationMonths = Math.max(1, state.dcaEndMonth - state.dcaStartMonth);

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#090D16] p-0.5">
          {([2, 3, 4] as const).map((ep: HalvingEpochId) => (
            <button
              key={ep}
              type="button"
              onClick={() => updateShared({ selectedEpoch: ep })}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                state.selectedEpoch === ep
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {ep}차 ({ep === 2 ? '2016' : ep === 3 ? '2020' : '2024·진행중'})
            </button>
          ))}
        </div>
      }
    >
      {(bundle) => (
        <Step05Content
          bundle={bundle}
          scopeId={scopeId}
          state={state}
          activeSchedule={activeSchedule}
          cursorFrac={cursorFrac}
          durationMonths={durationMonths}
          updateShared={updateShared}
          resetDefaults={resetDefaults}
          onScrub={(frac) => {
            setManualScrub(true);
            setCursorFrac(frac);
          }}
        />
      )}
    </GuideStageShell>
  );
};

interface Step05ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  state: import('./useBtcGuideData').GuideSharedState;
  activeSchedule: import('../../../types/realTest').HalvingSchedule;
  cursorFrac: number;
  durationMonths: number;
  updateShared: (patch: Record<string, unknown>) => void;
  resetDefaults: () => void;
  onScrub: (frac: number) => void;
}

const Step05Content: React.FC<Step05ContentProps> = ({
  bundle,
  scopeId,
  state,
  activeSchedule,
  cursorFrac,
  durationMonths,
  updateShared,
  resetDefaults,
  onScrub,
}) => {
  const { result, effectiveSchedule } = useMemo(
    () =>
      evaluateGuideDcaStrategy({
        baseSchedule: activeSchedule,
        priceHistory: bundle.dataset.priceHistory,
        liveSpotUsd: bundle.historyRes.liveSpot,
        dailyUsd: state.dcaDailyUsd,
        startMonthOffset: state.dcaStartMonth,
        endMonthOffset: state.dcaEndMonth,
        feeRatePct: state.dcaFeeRatePct,
      }),
    [
      activeSchedule,
      bundle.dataset.priceHistory,
      bundle.historyRes.liveSpot,
      state.dcaDailyUsd,
      state.dcaStartMonth,
      state.dcaEndMonth,
      state.dcaFeeRatePct,
    ],
  );

  const cycleEndDate = addCalendarMonthsUtc(activeSchedule.halvingDate, 44);
  const contextRows = useMemo(
    () =>
      bundle.dataset.priceHistory.filter(
        (r) =>
          r.date >= activeSchedule.halvingDate &&
          r.date <= cycleEndDate &&
          r.close > 0,
      ),
    [bundle.dataset.priceHistory, activeSchedule.halvingDate, cycleEndDate],
  );

  const executions = result.executions;
  const execCount = executions.length;
  const activeExecIndex =
    execCount > 0 ? Math.max(0, Math.min(execCount - 1, Math.round(cursorFrac * (execCount - 1)))) : 0;
  const activeExec = execCount > 0 ? executions[activeExecIndex] : null;
  const isAtEnd = execCount === 0 || activeExecIndex >= execCount - 1;

  // Live metrics synchronized with playback cursor
  const shownInvested = isAtEnd
    ? result.totalInvestedUsd
    : activeExec?.cumulativeGrossInvestedUsd ?? 0;
  const shownBtc = isAtEnd ? result.totalBtc : activeExec?.cumulativeBtc ?? 0;
  const shownAvgEntry = isAtEnd
    ? result.averageEntryPriceUsd
    : activeExec?.averageEntryPriceUsd ?? null;
  const shownValue = isAtEnd
    ? result.portfolioValueUsd
    : activeExec?.portfolioValueUsd ?? 0;
  const shownPnl = shownValue - shownInvested;
  const shownRoiPct = shownInvested > 0 ? (shownPnl / shownInvested) * 100 : null;

  const plotLeft = 64;
  const plotRight = 708;
  const plotTop = 32;
  const plotBottom = 278;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const minDate = contextRows[0]?.date ?? activeSchedule.halvingDate;
  const maxDate =
    cycleEndDate > (contextRows[contextRows.length - 1]?.date ?? '')
      ? cycleEndDate
      : contextRows[contextRows.length - 1]?.date ?? cycleEndDate;

  const minMs = Date.parse(`${minDate}T00:00:00Z`);
  const maxMs = Math.max(minMs + 86_400_000, Date.parse(`${maxDate}T00:00:00Z`));
  const dateToX = (iso: string) => {
    const ms = Date.parse(`${iso}T00:00:00Z`);
    return plotLeft + ((ms - minMs) / (maxMs - minMs)) * plotW;
  };

  const prices = contextRows.map((r) => r.close);
  const minP = prices.length > 0 ? Math.min(...prices) * 0.85 : 500;
  const maxP = prices.length > 0 ? Math.max(...prices) * 1.15 : 100_000;
  const logMinP = Math.log10(Math.max(1, minP));
  const logMaxP = Math.log10(Math.max(minP * 1.2, maxP));
  const priceToY = (p: number) =>
    plotBottom -
    ((Math.log10(Math.max(1, p)) - logMinP) / Math.max(1e-6, logMaxP - logMinP)) * plotH;

  const priceLine = useMemo(
    () =>
      contextRows
        .map((r) => `${dateToX(r.date).toFixed(1)},${priceToY(r.close).toFixed(1)}`)
        .join(' '),
    [contextRows, minMs, maxMs, logMinP, logMaxP],
  );

  const dcaX1 = Math.max(plotLeft, dateToX(effectiveSchedule.dcaStartDate));
  const dcaX2 = Math.min(plotRight, dateToX(effectiveSchedule.dcaLastScheduledBuyDate));
  const anchor30Date = addCalendarMonthsUtc(activeSchedule.halvingDate, 30);
  const anchor30X = dateToX(anchor30Date);

  // Daily buy dot markers up to activeExecIndex
  const dotStride = Math.max(1, Math.floor(execCount / 36));
  const buyDots = useMemo(() => {
    const pts: Array<{ x: number; y: number; active: boolean }> = [];
    for (let i = 0; i <= activeExecIndex && i < executions.length; i += dotStride) {
      const ex = executions[i];
      pts.push({
        x: dateToX(ex.date),
        y: priceToY(ex.priceUsd),
        active: i + dotStride > activeExecIndex,
      });
    }
    return pts;
  }, [executions, activeExecIndex, dotStride, minMs, maxMs, logMinP, logMaxP]);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/320] w-full max-h-[370px]">
          <svg
            viewBox="0 0 760 320"
            className="w-full h-full block select-none"
            role="img"
            aria-label="상승전환 구간 적립매수 시뮬레이션 차트"
          >
            <SvgDefs scopeId={scopeId} />
            <rect x={0} y={0} width={760} height={320} fill={VIS_SURFACES.stage} />
            <rect
              x={plotLeft}
              y={plotTop}
              width={plotW}
              height={plotH}
              fill={`url(#${getGridPatternId(scopeId)})`}
            />

            {/* Gold Highlighted Accumulation Window */}
            {dcaX2 > dcaX1 && (
              <rect
                x={dcaX1}
                y={plotTop}
                width={dcaX2 - dcaX1}
                height={plotH}
                fill={VIS_COLORS.gold.hex}
                fillOpacity={0.11}
                stroke={VIS_COLORS.gold.hex}
                strokeOpacity={0.45}
                strokeWidth={1}
              />
            )}

            {/* +30M Center Reference Line */}
            {anchor30X >= plotLeft && anchor30X <= plotRight && (
              <g>
                <line
                  x1={anchor30X}
                  y1={plotTop}
                  x2={anchor30X}
                  y2={plotBottom}
                  stroke={VIS_COLORS.gold.hex}
                  strokeOpacity={0.6}
                  strokeDasharray="4 4"
                />
                <text
                  x={anchor30X}
                  y={plotTop + 15}
                  textAnchor="middle"
                  fill={VIS_COLORS.gold.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  기준 +30M
                </text>
              </g>
            )}

            {/* Y Ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const p = Math.pow(10, logMinP + frac * (logMaxP - logMinP));
              const y = priceToY(p);
              return (
                <g key={frac}>
                  <line
                    x1={plotLeft}
                    y1={y}
                    x2={plotRight}
                    y2={y}
                    stroke={VIS_COLORS.gray.hex}
                    strokeOpacity={0.14}
                    strokeDasharray="2 4"
                  />
                  <text
                    x={plotLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill={VIS_COLORS.gray.hex}
                    fontSize="10"
                    className="font-mono-tabular"
                  >
                    {fmtUsdCompact(p, 0)}
                  </text>
                </g>
              );
            })}

            {/* Price Curve */}
            <polyline
              points={priceLine}
              fill="none"
              stroke={VIS_COLORS.white.hex}
              strokeWidth={1.6}
            />

            {/* Average Entry Price Horizontal Reference */}
            {shownAvgEntry !== null && shownAvgEntry > 0 && (
              <g>
                <line
                  x1={plotLeft}
                  y1={priceToY(shownAvgEntry)}
                  x2={plotRight}
                  y2={priceToY(shownAvgEntry)}
                  stroke={VIS_COLORS.blue.hex}
                  strokeWidth={1.2}
                  strokeDasharray="5 3"
                />
                <text
                  x={plotRight - 6}
                  y={priceToY(shownAvgEntry) - 6}
                  textAnchor="end"
                  fill={VIS_COLORS.blue.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  평균 매수가 {fmtUsdCompact(shownAvgEntry, 0)}
                </text>
              </g>
            )}

            {/* Daily Buy Event Dots */}
            {buyDots.map((dot, i) => (
              <circle
                key={i}
                cx={dot.x}
                cy={dot.y}
                r={dot.active ? 4.5 : 2.2}
                fill={VIS_COLORS.gold.hex}
                fillOpacity={dot.active ? 1 : 0.75}
                filter={dot.active ? `url(#${getGlowFilterId(scopeId)})` : undefined}
              />
            ))}

            {/* Current Cursor Line */}
            {activeExec && (
              <line
                x1={dateToX(activeExec.date)}
                y1={plotTop}
                x2={dateToX(activeExec.date)}
                y2={plotBottom}
                stroke={VIS_COLORS.gold.hex}
                strokeWidth={1.5}
                filter={`url(#${getGlowFilterId(scopeId)})`}
              />
            )}

            <rect
              x={plotLeft}
              y={plotTop}
              width={plotW}
              height={plotH}
              fill="none"
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={0.35}
            />

            <text
              x={plotLeft}
              y={plotBottom + 20}
              fill={VIS_COLORS.gray.hex}
              fontSize="10"
              className="font-mono-tabular"
            >
              매집 구간: {effectiveSchedule.dcaStartDate} ~ {effectiveSchedule.dcaLastScheduledBuyDate} (실행 {activeExec ? activeExec.dayIndex : 0} / {effectiveSchedule.totalScheduledDays}일)
            </text>
          </svg>
        </div>

        {/* Direct Manipulation Controls */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="flex flex-col gap-1 text-slate-300">
              <span className="flex justify-between">
                <span>하루 매수 금액</span>
                <span className="font-mono-tabular text-[#D6AD55]">
                  ${state.dcaDailyUsd.toFixed(0)}/일
                </span>
              </span>
              <input
                type="range"
                min={20}
                max={1000}
                step={10}
                value={Math.round(state.dcaDailyUsd)}
                onChange={(e) => updateShared({ dcaDailyUsd: Number(e.target.value) })}
                className="accent-[#D6AD55] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1 text-slate-300">
              <span className="flex justify-between">
                <span>매수 시작 시점</span>
                <span className="font-mono-tabular text-slate-100">
                  +{state.dcaStartMonth}개월
                </span>
              </span>
              <input
                type="range"
                min={12}
                max={33}
                step={1}
                value={state.dcaStartMonth}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  const nextEnd = Math.max(nextStart + 1, state.dcaEndMonth);
                  updateShared({ dcaStartMonth: nextStart, dcaEndMonth: nextEnd });
                }}
                className="accent-[#56B4D3] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1 text-slate-300">
              <span className="flex justify-between">
                <span>매수 종료 시점</span>
                <span className="font-mono-tabular text-slate-100">
                  +{state.dcaEndMonth}개월
                </span>
              </span>
              <input
                type="range"
                min={state.dcaStartMonth + 1}
                max={42}
                step={1}
                value={state.dcaEndMonth}
                onChange={(e) => updateShared({ dcaEndMonth: Number(e.target.value) })}
                className="accent-[#56B4D3] cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-1 text-slate-300">
              <span className="flex justify-between">
                <span>전체 매수 기간</span>
                <span className="font-mono-tabular text-slate-100">
                  {durationMonths}개월 ({effectiveSchedule.totalScheduledDays}일)
                </span>
              </span>
              <input
                type="range"
                min={3}
                max={24}
                step={1}
                value={durationMonths}
                onChange={(e) => {
                  const nextDur = Number(e.target.value);
                  updateShared({ dcaEndMonth: Math.min(44, state.dcaStartMonth + nextDur) });
                }}
                className="accent-[#52C49A] cursor-pointer"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-1 items-center gap-2 min-w-[200px]">
              <span className="text-[11px] text-slate-400 shrink-0">진행 시점</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={cursorFrac}
                onChange={(e) => onScrub(Number(e.target.value))}
                className="flex-1 accent-[#D6AD55] cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={resetDefaults}
              className="rounded border border-slate-700/80 bg-[#090D16] px-2.5 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              기본 전략 복원 (+24M~+36M)
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Synchronized Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs font-mono-tabular">
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">누적 투자금</div>
          <div className="mt-1 text-sm font-semibold text-slate-100">
            {fmtUsdCompact(shownInvested, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">누적 BTC 수량</div>
          <div className="mt-1 text-sm font-semibold text-[#D6AD55]">
            {fmtBtc(shownBtc, 4)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">평균 매수가</div>
          <div className="mt-1 text-sm font-semibold text-[#56B4D3]">
            {fmtUsdCompact(shownAvgEntry, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">
            {isAtEnd ? '최종 평가금액' : '시점 평가금액'}
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-100">
            {fmtUsdCompact(shownValue, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">미실현 손익</div>
          <div
            className={`mt-1 text-sm font-semibold ${
              shownPnl >= 0 ? 'text-[#52C49A]' : 'text-[#E77B7B]'
            }`}
          >
            {fmtSignedUsd(shownPnl, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">매수 금액 대비 수익률</div>
          <div
            className={`mt-1 text-sm font-semibold ${
              (shownRoiPct ?? 0) >= 0 ? 'text-[#52C49A]' : 'text-[#E77B7B]'
            }`}
          >
            {fmtPct(shownRoiPct, true, 1)}
          </div>
        </div>
      </div>
    </div>
  );
};
