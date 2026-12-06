import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import type { HalvingEpochId } from '../../../types/realTest';
import {
  computeCyclePhaseMetrics,
  fmtPct,
  fmtUsdCompact,
  type GuidePhaseId,
} from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';
import { getGuideSharedState } from './useBtcGuideData';

const PHASE_COLORS: Record<GuidePhaseId, string> = {
  bull: VIS_COLORS.green.hex,
  bear: VIS_COLORS.red.hex,
  post: VIS_COLORS.gold.hex,
};

export const Step03CyclePhasesStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s3-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { selectedEpoch } = getGuideSharedState(stageProps.sharedState);

  const [focusedPhase, setFocusedPhase] = useState<GuidePhaseId | null>(null);
  const [manualLock, setManualLock] = useState<boolean>(false);

  // Sequential automated walkthrough: Full -> Bull -> Full -> Bear -> Full -> Post
  useEffect(() => {
    if (!stageProps.playback.playing || manualLock) return;
    const sequence: Array<GuidePhaseId | null> = [
      null,
      'bull',
      null,
      'bear',
      null,
      'post',
    ];
    let stepCursor = 0;
    setFocusedPhase(sequence[0]);

    const timer = window.setInterval(() => {
      stepCursor += 1;
      if (stepCursor >= sequence.length) {
        if (!stageProps.playback.loop) {
          setFocusedPhase(null);
          return;
        }
        stepCursor = 0;
      }
      setFocusedPhase(sequence[stepCursor]);
    }, 2600);

    return () => window.clearInterval(timer);
  }, [stageProps.playback.playing, stageProps.playback.loop, manualLock, stageProps.playback.generation]);

  const setEpoch = (epoch: HalvingEpochId) => {
    stageProps.setSharedState((prev) => ({ ...prev, selectedEpoch: epoch }));
  };

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div
          role="group"
          aria-label="사이클 선택"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#090D16] p-0.5"
        >
          {([2, 3, 4] as const).map((ep) => {
            const active = selectedEpoch === ep;
            return (
              <button
                key={ep}
                type="button"
                onClick={() => {
                  setEpoch(ep);
                  setManualLock(true);
                  setFocusedPhase(null);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-800 text-[#D6AD55]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {ep}차 ({ep === 2 ? '2016' : ep === 3 ? '2020' : '2024·진행중'})
              </button>
            );
          })}
        </div>
      }
    >
      {(bundle) => (
        <Step03Content
          bundle={bundle}
          scopeId={scopeId}
          selectedEpoch={selectedEpoch}
          focusedPhase={focusedPhase}
          reducedMotion={stageProps.playback.reducedMotion}
          onSelectPhase={(nextPhase) => {
            setManualLock(true);
            setFocusedPhase(nextPhase);
          }}
        />
      )}
    </GuideStageShell>
  );
};

interface Step03ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  selectedEpoch: HalvingEpochId;
  focusedPhase: GuidePhaseId | null;
  reducedMotion: boolean;
  onSelectPhase: (phase: GuidePhaseId | null) => void;
}

const Step03Content: React.FC<Step03ContentProps> = ({
  bundle,
  scopeId,
  selectedEpoch,
  focusedPhase,
  reducedMotion,
  onSelectPhase,
}) => {
  const [zoomRange, setZoomRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 1,
  });
  const zoomRef = useRef(zoomRange);
  zoomRef.current = zoomRange;

  const { priceHistory, halvings } = bundle.dataset;
  const latestDataDate = priceHistory[priceHistory.length - 1]?.date ?? '';
  const halving =
    halvings.find((h) => h.epoch === selectedEpoch) ??
    halvings.find((h) => h.epoch === 3) ??
    halvings[0];
  const nextHalving = halvings.find((h) => h.epoch === halving.epoch + 1) ?? null;

  const phases = useMemo(
    () =>
      computeCyclePhaseMetrics(
        priceHistory,
        halving,
        nextHalving && !nextHalving.isProjected ? nextHalving.date : null,
        latestDataDate,
      ),
    [priceHistory, halving, nextHalving, latestDataDate],
  );

  const cycleStartDays = phases[0]?.startDays ?? halving.daysSinceGenesis;
  const cycleEndDays = phases[phases.length - 1]?.endDays ?? cycleStartDays + 1460;
  const totalDaysSpan = Math.max(1, cycleEndDays - cycleStartDays);

  const focusedMeta = phases.find((p) => p.id === focusedPhase) ?? null;
  const targetStartFrac = focusedMeta
    ? Math.max(0, (focusedMeta.startDays - cycleStartDays) / totalDaysSpan - 0.02)
    : 0;
  const targetEndFrac = focusedMeta
    ? Math.min(1, (focusedMeta.endDays - cycleStartDays) / totalDaysSpan + 0.02)
    : 1;

  useEffect(() => {
    if (reducedMotion) {
      setZoomRange({ start: targetStartFrac, end: targetEndFrac });
      return;
    }
    const s0 = zoomRef.current.start;
    const e0 = zoomRef.current.end;
    let rafId = 0;
    const startMs = performance.now();
    const durationMs = 520;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setZoomRange({
        start: s0 + (targetStartFrac - s0) * eased,
        end: e0 + (targetEndFrac - e0) * eased,
      });
      if (t < 1) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [targetStartFrac, targetEndFrac, reducedMotion]);

  const viewMinDays = cycleStartDays + zoomRange.start * totalDaysSpan;
  const viewMaxDays = cycleStartDays + zoomRange.end * totalDaysSpan;

  const cycleRows = useMemo(
    () =>
      priceHistory.filter(
        (pt) =>
          pt.daysSinceGenesis >= cycleStartDays &&
          pt.daysSinceGenesis <= cycleEndDays &&
          pt.close > 0,
      ),
    [priceHistory, cycleStartDays, cycleEndDays],
  );

  const visibleRows = useMemo(
    () =>
      cycleRows.filter(
        (pt) =>
          pt.daysSinceGenesis >= viewMinDays - 15 &&
          pt.daysSinceGenesis <= viewMaxDays + 15,
      ),
    [cycleRows, viewMinDays, viewMaxDays],
  );

  const minY = useMemo(() => {
    const vals = visibleRows.map((r) => r.close);
    return vals.length > 0 ? Math.min(...vals) * 0.85 : 500;
  }, [visibleRows]);

  const maxY = useMemo(() => {
    const vals = visibleRows.map((r) => r.close);
    return vals.length > 0 ? Math.max(...vals) * 1.15 : 100_000;
  }, [visibleRows]);

  const plotLeft = 64;
  const plotRight = 708;
  const plotTop = 34;
  const plotBottom = 292;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const daysToX = (d: number) =>
    plotLeft + ((d - viewMinDays) / Math.max(1, viewMaxDays - viewMinDays)) * plotW;

  const logMinY = Math.log10(Math.max(1, minY));
  const logMaxY = Math.log10(Math.max(minY * 1.2, maxY));
  const priceToY = (p: number) =>
    plotBottom -
    ((Math.log10(Math.max(1, p)) - logMinY) / Math.max(1e-6, logMaxY - logMinY)) * plotH;

  const pricePolyline = useMemo(
    () =>
      cycleRows
        .map((pt) => `${daysToX(pt.daysSinceGenesis).toFixed(1)},${priceToY(pt.close).toFixed(1)}`)
        .join(' '),
    [cycleRows, viewMinDays, viewMaxDays, logMinY, logMaxY],
  );

  const yGridTicks = useMemo(() => {
    const steps = 4;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const frac = i / steps;
      return Math.pow(10, logMinY + frac * (logMaxY - logMinY));
    });
  }, [logMinY, logMaxY]);

  const isIncompleteCycle = Boolean(halving.isCurrentEpoch) || latestDataDate < (phases[2]?.endDate ?? '');

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/340] w-full max-h-[400px]">
          <svg
            viewBox="0 0 760 340"
            className="w-full h-full block select-none"
            role="img"
            aria-label="반감기 사이클 세 구간 분리 및 확대 차트"
          >
            <SvgDefs scopeId={scopeId} />
            <defs>
              <clipPath id={`${scopeId}-clip`}>
                <rect x={plotLeft} y={plotTop} width={plotW} height={plotH} />
              </clipPath>
            </defs>

            <rect x={0} y={0} width={760} height={340} fill={VIS_SURFACES.stage} />
            <rect
              x={plotLeft}
              y={plotTop}
              width={plotW}
              height={plotH}
              fill={`url(#${getGridPatternId(scopeId)})`}
            />

            <g clipPath={`url(#${scopeId}-clip)`}>
              {/* Colored Phase Zones */}
              {phases.map((phase) => {
                const x1 = daysToX(phase.startDays);
                const x2 = daysToX(phase.endDays);
                const isFocused = focusedPhase === phase.id;
                const zoneColor = PHASE_COLORS[phase.id];

                return (
                  <g
                    key={phase.id}
                    className="cursor-pointer"
                    onClick={() => onSelectPhase(focusedPhase === phase.id ? null : phase.id)}
                  >
                    <rect
                      x={x1}
                      y={plotTop}
                      width={Math.max(2, x2 - x1)}
                      height={plotH}
                      fill={zoneColor}
                      fillOpacity={isFocused ? 0.16 : 0.08}
                      stroke={isFocused ? VIS_COLORS.gold.hex : zoneColor}
                      strokeOpacity={isFocused ? 0.95 : 0.35}
                      strokeWidth={isFocused ? 2 : 1}
                      filter={isFocused ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                    />
                    <text
                      x={(Math.max(plotLeft, x1) + Math.min(plotRight, x2)) / 2}
                      y={plotTop + 18}
                      textAnchor="middle"
                      fill={zoneColor}
                      fontSize="11"
                      fontWeight={600}
                    >
                      {phase.label} ({phase.periodLabel})
                    </text>
                  </g>
                );
              })}

              {/* Price Line */}
              <polyline
                points={pricePolyline}
                fill="none"
                stroke={VIS_COLORS.white.hex}
                strokeWidth={1.75}
              />
            </g>

            {/* Y-axis labels */}
            {yGridTicks.map((val, idx) => {
              const y = priceToY(val);
              return (
                <g key={idx}>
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
                    {fmtUsdCompact(val, 0)}
                  </text>
                </g>
              );
            })}

            <rect
              x={plotLeft}
              y={plotTop}
              width={plotW}
              height={plotH}
              fill="none"
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={0.35}
            />

            {/* Status caption bottom */}
            <text
              x={plotLeft}
              y={plotBottom + 22}
              fill={VIS_COLORS.gray.hex}
              fontSize="10.5"
              className="font-mono-tabular"
            >
              기준: {halving.epoch}차 반감기 ({halving.date}) {isIncompleteCycle ? '· 미완료 사이클 (진행 중)' : '· 완료된 사이클'}
            </text>
          </svg>
        </div>

        {/* Phase Selector Strip */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectPhase(null)}
              className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                focusedPhase === null
                  ? 'border-[#D6AD55]/70 bg-[#D6AD55]/12 text-[#D6AD55]'
                  : 'border-slate-700/80 bg-[#090D16] text-slate-400 hover:text-slate-200'
              }`}
            >
              전체 사이클
            </button>
            {phases.map((p) => {
              const active = focusedPhase === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPhase(focusedPhase === p.id ? null : p.id)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#D6AD55] bg-[#D6AD55]/12 text-slate-100'
                      : 'border-slate-700/80 bg-[#090D16] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span style={{ color: PHASE_COLORS[p.id] }}>● </span>
                  {p.label} ({p.periodLabel})
                </button>
              );
            })}
          </div>

          <span className="text-[11px] text-slate-400">
            구간을 클릭하면 해당 영역으로 확대됩니다
          </span>
        </div>
      </div>

      {/* Segment Metrics Cards (Focused segment highlighted, all 3 comparable) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {phases.map((p) => {
          const isFocused = focusedPhase === p.id;
          const accentHex = PHASE_COLORS[p.id];
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPhase(focusedPhase === p.id ? null : p.id)}
              className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer space-y-2 ${
                isFocused
                  ? 'border-[#D6AD55] bg-[#121622]'
                  : 'border-slate-800/80 bg-[#0A0F1A] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: accentHex }}>
                  {p.label} · {p.periodLabel}
                </span>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {p.isIncomplete ? (p.hasData ? '진행 중' : '미도래') : '완료'}
                </span>
              </div>

              {p.hasData ? (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono-tabular">
                  <div className="text-slate-400">
                    시작 / 종료
                    <div className="text-slate-200">
                      {fmtUsdCompact(p.startPrice)} → {fmtUsdCompact(p.endPrice)}
                    </div>
                  </div>
                  <div className="text-slate-400">
                    구간 수익률
                    <div
                      className={
                        (p.returnPct ?? 0) >= 0 ? 'text-[#52C49A]' : 'text-[#E77B7B]'
                      }
                    >
                      {fmtPct(p.returnPct, true, 1)}
                    </div>
                  </div>
                  <div className="text-slate-400">
                    최고 / 최저
                    <div className="text-slate-200">
                      {fmtUsdCompact(p.highPrice)} / {fmtUsdCompact(p.lowPrice)}
                    </div>
                  </div>
                  <div className="text-slate-400">
                    최대 낙폭(MDD)
                    <div className="text-[#E77B7B]">
                      {p.mddPct !== null ? `${p.mddPct.toFixed(1)}%` : '—'}
                    </div>
                  </div>
                  <div className="col-span-2 text-slate-500 pt-0.5">
                    기간: {p.startDate} ~ {p.actualEndDate} ({p.dayCount}일)
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-3">
                  해당 구간은 아직 도래하지 않아 데이터가 존재하지 않습니다.
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
