import React, { useEffect, useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import { buildHalvingSchedules } from '../../../quant/realTest/halvingSchedule';
import { PUT_RISK_FREE_RATE } from '../../../quant/realTest/putOptionStrategy';
import type { HalvingEpochId } from '../../../types/realTest';
import {
  buildPutHedgeComparison,
  evaluateGuideDcaStrategy,
  fmtBtc,
  fmtPct,
  fmtSignedUsd,
  fmtUsdCompact,
} from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';
import { getGuideSharedState } from './useBtcGuideData';

export const Step06PutHedgeStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s6-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const state = getGuideSharedState(stageProps.sharedState);

  const [viewTab, setViewTab] = useState<'portfolio' | 'payoff'>('portfolio');
  const [cursorFrac, setCursorFrac] = useState<number>(1);
  const [manualScrub, setManualScrub] = useState<boolean>(false);
  const [simSpotPrice, setSimSpotPrice] = useState<number | null>(null);

  const schedules = useMemo(() => buildHalvingSchedules(), []);
  const activeSchedule =
    schedules.find((s) => s.epoch === state.selectedEpoch) ?? schedules[1];

  useEffect(() => {
    setManualScrub(false);
    setCursorFrac(0.08);
    setSimSpotPrice(null);
  }, [stageProps.playback.generation, state.selectedEpoch]);

  useEffect(() => {
    if (
      viewTab !== 'portfolio' ||
      !stageProps.playback.playing ||
      manualScrub ||
      stageProps.playback.reducedMotion
    ) {
      return;
    }
    let rafId = 0;
    let lastNow = performance.now();
    const durationMs = 7000;
    const tick = (now: number) => {
      const dt = now - lastNow;
      lastNow = now;
      setCursorFrac((prev) => {
        const next = prev + dt / durationMs;
        if (next >= 1) {
          return stageProps.playback.loop ? 0.04 : 1;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    viewTab,
    stageProps.playback.playing,
    stageProps.playback.loop,
    stageProps.playback.reducedMotion,
    manualScrub,
  ]);

  const updateEpoch = (ep: HalvingEpochId) => {
    stageProps.setSharedState((prev) => ({ ...prev, selectedEpoch: ep }));
  };

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-md border border-slate-800 bg-[#090D16] p-0.5">
            {([2, 3, 4] as const).map((ep) => (
              <button
                key={ep}
                type="button"
                onClick={() => updateEpoch(ep)}
                className={`rounded px-2 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  state.selectedEpoch === ep
                    ? 'bg-slate-800 text-[#D6AD55]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ep}차 ({ep === 2 ? '2016' : ep === 3 ? '2020' : '2024'})
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-md border border-slate-800 bg-[#090D16] p-0.5">
            <button
              type="button"
              onClick={() => setViewTab('portfolio')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewTab === 'portfolio'
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              포트폴리오 A vs B
            </button>
            <button
              type="button"
              onClick={() => setViewTab('payoff')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                viewTab === 'payoff'
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              풋옵션 손익 구조
            </button>
          </div>
        </div>
      }
    >
      {(bundle) => (
        <Step06Content
          bundle={bundle}
          scopeId={scopeId}
          state={state}
          activeSchedule={activeSchedule}
          viewTab={viewTab}
          cursorFrac={cursorFrac}
          simSpotPrice={simSpotPrice}
          onScrub={(frac) => {
            setManualScrub(true);
            setCursorFrac(frac);
          }}
          onChangeSimSpot={setSimSpotPrice}
        />
      )}
    </GuideStageShell>
  );
};

interface Step06ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  state: import('./useBtcGuideData').GuideSharedState;
  activeSchedule: import('../../../types/realTest').HalvingSchedule;
  viewTab: 'portfolio' | 'payoff';
  cursorFrac: number;
  simSpotPrice: number | null;
  onScrub: (frac: number) => void;
  onChangeSimSpot: (price: number) => void;
}

const Step06Content: React.FC<Step06ContentProps> = ({
  bundle,
  scopeId,
  state,
  activeSchedule,
  viewTab,
  cursorFrac,
  simSpotPrice,
  onScrub,
  onChangeSimSpot,
}) => {
  const dcaEval = useMemo(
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

  const btcQty = dcaEval.result.totalBtc > 0 ? dcaEval.result.totalBtc : 1;

  const hedgeSummary = useMemo(
    () =>
      buildPutHedgeComparison({
        schedule: activeSchedule,
        dailyRows: dcaEval.dailyRows,
        priceByDate: dcaEval.priceByDate,
        latestDataDate: dcaEval.latestDataDate,
        btcQty,
      }),
    [activeSchedule, dcaEval.dailyRows, dcaEval.priceByDate, dcaEval.latestDataDate, btcQty],
  );

  const { putOption, timeline } = hedgeSummary;
  const timelineLen = timeline.length;
  const activeIdx =
    timelineLen > 0
      ? Math.max(0, Math.min(timelineLen - 1, Math.round(cursorFrac * (timelineLen - 1))))
      : 0;
  const activePt = timelineLen > 0 ? timeline[activeIdx] : null;

  const entrySpot = putOption.entrySpotUsd ?? 50_000;
  const effectiveSpotForPayoff =
    simSpotPrice ?? putOption.expirySpotUsd ?? entrySpot * 0.65;

  const sliderMin = Math.max(100, Math.round(entrySpot * 0.25));
  const sliderMax = Math.round(entrySpot * 1.55);

  const interactiveIntrinsicUsd = putOption.strikes.reduce(
    (acc, s) => acc + s.contractQtyBtc * Math.max(s.strikePriceUsd - effectiveSpotForPayoff, 0),
    0,
  );
  const totalPremiumUsd = putOption.totalPremiumUsd ?? 0;
  const interactiveNetOptionPnl = interactiveIntrinsicUsd - totalPremiumUsd;

  const plotLeft = 66;
  const plotRight = 708;
  const plotTop = 32;
  const plotBottom = 276;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const renderPortfolioComparisonChart = () => {
    if (timeline.length === 0) {
      return (
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          선택한 사이클의 풋옵션 진입 시점(+18M: {putOption.entryDate}) 데이터가 아직 도래하지 않았습니다. 2차(2016) 또는 3차(2020) 사이클을 선택해 확인해 보세요.
        </div>
      );
    }

    const allValues = timeline.flatMap((p) => [p.btcOnlyValueUsd, p.hedgedTotalValueUsd]);
    const minV = Math.min(...allValues) * 0.92;
    const maxV = Math.max(...allValues) * 1.06;
    const mapX = (idx: number) =>
      plotLeft + (idx / Math.max(1, timeline.length - 1)) * plotW;
    const mapY = (v: number) =>
      plotBottom - ((v - minV) / Math.max(1, maxV - minV)) * plotH;

    const lineA = timeline
      .map((p, i) => `${mapX(i).toFixed(1)},${mapY(p.btcOnlyValueUsd).toFixed(1)}`)
      .join(' ');
    const lineB = timeline
      .map((p, i) => `${mapX(i).toFixed(1)},${mapY(p.hedgedTotalValueUsd).toFixed(1)}`)
      .join(' ');

    const activeX = mapX(activeIdx);

    return (
      <svg
        viewBox="0 0 760 320"
        className="w-full h-full block select-none"
        role="img"
        aria-label="BTC 단독 보유 대 BTC+풋옵션 포트폴리오 비교 차트"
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

        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const v = minV + f * (maxV - minV);
          const y = mapY(v);
          return (
            <g key={f}>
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
                {fmtUsdCompact(v, 0)}
              </text>
            </g>
          );
        })}

        {/* Highlight gap between B and A */}
        {timeline.length > 1 && (
          <polygon
            points={[
              ...timeline.map((p, i) => `${mapX(i).toFixed(1)},${mapY(p.hedgedTotalValueUsd).toFixed(1)}`),
              ...[...timeline]
                .reverse()
                .map((p, i) => `${mapX(timeline.length - 1 - i).toFixed(1)},${mapY(p.btcOnlyValueUsd).toFixed(1)}`),
            ].join(' ')}
            fill={VIS_COLORS.gold.hex}
            fillOpacity={0.09}
          />
        )}

        {/* Portfolio A: BTC Only */}
        <polyline
          points={lineA}
          fill="none"
          stroke={VIS_COLORS.white.hex}
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />

        {/* Portfolio B: BTC + Put Option */}
        <polyline
          points={lineB}
          fill="none"
          stroke={VIS_COLORS.gold.hex}
          strokeWidth={2.2}
          filter={`url(#${getGlowFilterId(scopeId)})`}
        />

        {activePt && (
          <g>
            <line
              x1={activeX}
              y1={plotTop}
              x2={activeX}
              y2={plotBottom}
              stroke={VIS_COLORS.gold.hex}
              strokeOpacity={0.45}
              strokeDasharray="3 3"
            />
            <circle
              cx={activeX}
              cy={mapY(activePt.btcOnlyValueUsd)}
              r={4}
              fill={VIS_SURFACES.stage}
              stroke={VIS_COLORS.white.hex}
              strokeWidth={1.5}
            />
            <circle
              cx={activeX}
              cy={mapY(activePt.hedgedTotalValueUsd)}
              r={5}
              fill={VIS_COLORS.gold.hex}
              filter={`url(#${getGlowFilterId(scopeId)})`}
            />
          </g>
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
          x={plotLeft + 10}
          y={plotTop + 16}
          fill={VIS_COLORS.white.hex}
          fontSize="10.5"
        >
          — Portfolio A: BTC만 보유 ({fmtBtc(btcQty, 4)})
        </text>
        <text
          x={plotLeft + 10}
          y={plotTop + 32}
          fill={VIS_COLORS.gold.hex}
          fontSize="10.5"
        >
          — Portfolio B: BTC + 5개 행사가격 풋옵션 (프리미엄 차감 반영)
        </text>
      </svg>
    );
  };

  const renderPayoffChart = () => {
    const curve = putOption.payoffCurve;
    if (curve.length === 0) {
      return (
        <div className="flex h-64 items-center justify-center text-xs text-slate-400">
          해당 사이클의 풋옵션 페이오프 커브를 계산할 수 있는 진입 시점 데이터가 없습니다.
        </div>
      );
    }

    const minX = curve[0].btcPriceUsd;
    const maxX = curve[curve.length - 1].btcPriceUsd;
    const netVals = curve.map((p) => p.netProfitUsd);
    const minY = Math.min(-totalPremiumUsd * 1.15, ...netVals);
    const maxY = Math.max(totalPremiumUsd * 1.2, ...netVals) * 1.05;

    const mapX = (px: number) =>
      plotLeft + ((px - minX) / Math.max(1, maxX - minX)) * plotW;
    const mapY = (py: number) =>
      plotBottom - ((py - minY) / Math.max(1, maxY - minY)) * plotH;

    const zeroY = mapY(0);
    const curvePts = curve
      .map((p) => `${mapX(p.btcPriceUsd).toFixed(1)},${mapY(p.netProfitUsd).toFixed(1)}`)
      .join(' ');
    const simX = mapX(Math.max(minX, Math.min(maxX, effectiveSpotForPayoff)));
    const simY = mapY(interactiveNetOptionPnl);

    return (
      <svg
        viewBox="0 0 760 320"
        className="w-full h-full block select-none"
        role="img"
        aria-label="만기 시 BTC 가격에 따른 풋옵션 순손익 그래프"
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

        {/* Zero PnL Breakeven Line */}
        <line
          x1={plotLeft}
          y1={zeroY}
          x2={plotRight}
          y2={zeroY}
          stroke={VIS_COLORS.gray.hex}
          strokeOpacity={0.65}
          strokeDasharray="4 4"
        />
        <text
          x={plotLeft - 8}
          y={zeroY + 3.5}
          textAnchor="end"
          fill={VIS_COLORS.gray.hex}
          fontSize="10"
          className="font-mono-tabular"
        >
          $0
        </text>

        {/* 5 Strike vertical hairlines */}
        {putOption.strikes.map((s) => {
          const sx = mapX(s.strikePriceUsd);
          if (sx < plotLeft || sx > plotRight) return null;
          return (
            <g key={s.strikeIndex}>
              <line
                x1={sx}
                y1={plotTop}
                x2={sx}
                y2={plotBottom}
                stroke={VIS_COLORS.purple.hex}
                strokeOpacity={0.3}
                strokeDasharray="2 4"
              />
            </g>
          );
        })}

        {/* Payoff Curve */}
        <polyline
          points={curvePts}
          fill="none"
          stroke={VIS_COLORS.gold.hex}
          strokeWidth={2.2}
          filter={`url(#${getGlowFilterId(scopeId)})`}
        />

        {/* Interactive Spot Marker */}
        <line
          x1={simX}
          y1={plotTop}
          x2={simX}
          y2={plotBottom}
          stroke={VIS_COLORS.blue.hex}
          strokeDasharray="3 3"
        />
        <circle
          cx={simX}
          cy={simY}
          r={5.5}
          fill={interactiveNetOptionPnl >= 0 ? VIS_COLORS.green.hex : VIS_COLORS.red.hex}
          stroke={VIS_SURFACES.stage}
          strokeWidth={1.5}
          filter={`url(#${getGlowFilterId(scopeId)})`}
        />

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
          x={plotLeft + 10}
          y={plotTop + 16}
          fill={VIS_COLORS.gold.hex}
          fontSize="10.5"
          className="font-mono-tabular"
        >
          5개 행사가격 (ATM · 25% · 50% · 75% · 100% RV OTM) · r={(PUT_RISK_FREE_RATE * 100).toFixed(0)}% · IV=30일 실현변동성
        </text>
      </svg>
    );
  };

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/320] w-full max-h-[370px]">
          {viewTab === 'portfolio' ? renderPortfolioComparisonChart() : renderPayoffChart()}
        </div>

        {/* Controls */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3">
          {viewTab === 'portfolio' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-1 items-center gap-2 min-w-[200px]">
                <span className="text-slate-400 shrink-0">1년 방어 구간 경과</span>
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
              {activePt && (
                <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
                  <span className="text-slate-300">{activePt.date}</span>
                  <span className="text-slate-200">
                    BTC {fmtUsdCompact(activePt.btcPriceUsd, 0)}
                  </span>
                  <span className="text-[#D6AD55]">
                    옵션 평가가치 {fmtUsdCompact(activePt.putMarketValueUsd, 0)}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-300">만기 시 BTC 가격 시뮬레이션</span>
                <span className="font-mono-tabular text-[#D6AD55]">
                  {fmtUsdCompact(effectiveSpotForPayoff, 0)} (진입가 {fmtUsdCompact(entrySpot, 0)} 대비{' '}
                  {fmtPct(((effectiveSpotForPayoff - entrySpot) / entrySpot) * 100, true, 1)})
                </span>
              </div>
              <input
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={Math.max(50, Math.round((sliderMax - sliderMin) / 100))}
                value={Math.round(effectiveSpotForPayoff)}
                onChange={(e) => onChangeSimSpot(Number(e.target.value))}
                className="w-full accent-[#D6AD55] cursor-pointer"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-400">
                <span>옵션 내재가치: {fmtUsdCompact(interactiveIntrinsicUsd, 0)}</span>
                <span>
                  매수자 순손익(프리미엄 차감):{' '}
                  <strong
                    className={
                      interactiveNetOptionPnl >= 0 ? 'text-[#52C49A]' : 'text-[#E77B7B]'
                    }
                  >
                    {fmtSignedUsd(interactiveNetOptionPnl, 0)}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Required Comparison & Hedge KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs font-mono-tabular">
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">풋옵션 매수 비용</div>
          <div className="mt-1 text-sm font-semibold text-[#E5A56B]">
            {fmtUsdCompact(putOption.totalPremiumUsd, 0)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            RV {putOption.rv30dAnnualized !== null ? `${(putOption.rv30dAnnualized * 100).toFixed(1)}%` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">옵션 만기 순손익</div>
          <div
            className={`mt-1 text-sm font-semibold ${
              (putOption.netProfitUsd ?? 0) >= 0 ? 'text-[#52C49A]' : 'text-[#E77B7B]'
            }`}
          >
            {putOption.status === 'completed'
              ? fmtSignedUsd(putOption.netProfitUsd, 0)
              : putOption.statusLabel}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            정산금 {fmtUsdCompact(putOption.totalPayoffUsd, 0)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">BTC 단독 평가금액</div>
          <div className="mt-1 text-sm font-semibold text-slate-100">
            {fmtUsdCompact(hedgeSummary.expiryBtcValueUsd, 0)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            보유 {fmtBtc(btcQty, 4)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3">
          <div className="text-[11px] text-slate-400">옵션 포함 총평가금액</div>
          <div className="mt-1 text-sm font-semibold text-[#D6AD55]">
            {fmtUsdCompact(hedgeSummary.hedgedNetAfterPremiumUsd, 0)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">
            프리미엄 비용 반영 기준
          </div>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-3 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-slate-400">적용 전후 MDD 비교</div>
          <div className="mt-1 text-xs font-semibold text-slate-200">
            <span className="text-[#E77B7B]">
              {hedgeSummary.btcOnlyMddPct !== null ? `${hedgeSummary.btcOnlyMddPct.toFixed(1)}%` : '—'}
            </span>
            {' → '}
            <span className="text-[#52C49A]">
              {hedgeSummary.hedgedMddPct !== null ? `${hedgeSummary.hedgedMddPct.toFixed(1)}%` : '—'}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500">BTC 단독 → 풋옵션 결합</div>
        </div>
      </div>
    </div>
  );
};
