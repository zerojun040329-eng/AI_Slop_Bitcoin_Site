import React, { useEffect, useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import { addCalendarMonthsUtc, buildHalvingSchedules } from '../../../quant/realTest/halvingSchedule';
import { fmtUsdCompact } from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';
import { getGuideSharedState } from './useBtcGuideData';

interface StrategyMilestone {
  step: number;
  monthOffset: number;
  title: string;
  action: string;
  color: string;
}

const STRATEGY_MILESTONES: readonly StrategyMilestone[] = [
  { step: 1, monthOffset: 0, title: '1. 반감기 발생', action: '새로운 4년 공급 주기 시작 (0개월)', color: VIS_COLORS.blue.hex },
  { step: 2, monthOffset: 9, title: '2. 상승 구간', action: '반감기 이후 0~18개월 확장 흐름 관찰', color: VIS_COLORS.green.hex },
  { step: 3, monthOffset: 18, title: '3. 하락 구간 진입', action: '반감기 +18개월 — 변동성 · 조정 위험 구간', color: VIS_COLORS.red.hex },
  { step: 4, monthOffset: 18.5, title: '4. 풋옵션 매수 시점', action: '하락 구간 방어용 1년 만기 5-Strike 풋옵션 매수', color: VIS_COLORS.purple.hex },
  { step: 5, monthOffset: 30, title: '5. 상승전환 구간 시작', action: '반감기 +30개월 — 다음 주기 전환 기준점', color: VIS_COLORS.gold.hex },
  { step: 6, monthOffset: 24, title: '6. 적립매수 시작', action: '기준점 -6개월(+24개월)부터 매일 동일 금액 매수', color: VIS_COLORS.gold.hex },
  { step: 7, monthOffset: 36, title: '7. 적립매수 종료', action: '기준점 +6개월(+36개월)까지 총 12개월 매집 완료', color: VIS_COLORS.gold.hex },
  { step: 8, monthOffset: 42, title: '8. BTC 장기 보유', action: '누적된 BTC를 매도하지 않고 장기 보유 유지', color: VIS_COLORS.white.hex },
  { step: 9, monthOffset: 26, title: '9. 풋옵션 하락 방어', action: '하락장 발생 시 옵션 가치 상승으로 포트폴리오 손실 완충', color: VIS_COLORS.green.hex },
];

export const Step07UnifiedTimelineStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s7-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const state = getGuideSharedState(stageProps.sharedState);

  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [manual, setManual] = useState<boolean>(false);

  const schedules = useMemo(() => buildHalvingSchedules(), []);
  const activeSchedule =
    schedules.find((s) => s.epoch === state.selectedEpoch) ?? schedules[1];

  useEffect(() => {
    setManual(false);
    setActiveIdx(0);
  }, [stageProps.playback.generation, state.selectedEpoch]);

  useEffect(() => {
    if (!stageProps.playback.playing || manual || stageProps.playback.reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => {
        if (prev + 1 >= STRATEGY_MILESTONES.length) {
          return stageProps.playback.loop ? 0 : prev;
        }
        return prev + 1;
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [stageProps.playback.playing, stageProps.playback.loop, stageProps.playback.reducedMotion, manual]);

  const currentMilestone = STRATEGY_MILESTONES[activeIdx] ?? STRATEGY_MILESTONES[0];

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div className="inline-flex rounded-md border border-slate-800 bg-[#090D16] p-0.5">
          {([2, 3, 4] as const).map((ep) => (
            <button
              key={ep}
              type="button"
              onClick={() => {
                stageProps.setSharedState((prev) => ({ ...prev, selectedEpoch: ep }));
                setManual(true);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                state.selectedEpoch === ep
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {ep}차 ({ep === 2 ? '2016' : ep === 3 ? '2020' : '2024'})
            </button>
          ))}
        </div>
      }
    >
      {(bundle) => (
        <Step07Content
          bundle={bundle}
          scopeId={scopeId}
          activeSchedule={activeSchedule}
          activeIdx={activeIdx}
          currentMilestone={currentMilestone}
          onSelectMilestone={(idx) => {
            setManual(true);
            setActiveIdx(idx);
          }}
        />
      )}
    </GuideStageShell>
  );
};

interface Step07ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  activeSchedule: import('../../../types/realTest').HalvingSchedule;
  activeIdx: number;
  currentMilestone: StrategyMilestone;
  onSelectMilestone: (idx: number) => void;
}

const Step07Content: React.FC<Step07ContentProps> = ({
  bundle,
  scopeId,
  activeSchedule,
  activeIdx,
  currentMilestone,
  onSelectMilestone,
}) => {
  const cycleEndDate = addCalendarMonthsUtc(activeSchedule.halvingDate, 48);
  const rows = useMemo(
    () =>
      bundle.dataset.priceHistory.filter(
        (r) => r.date >= activeSchedule.halvingDate && r.date <= cycleEndDate && r.close > 0,
      ),
    [bundle.dataset.priceHistory, activeSchedule.halvingDate, cycleEndDate],
  );

  const plotLeft = 64;
  const plotRight = 708;
  const plotTop = 32;
  const plotBottom = 258;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const minMs = Date.parse(`${activeSchedule.halvingDate}T00:00:00Z`);
  const maxMs = Math.max(minMs + 86_400_000, Date.parse(`${cycleEndDate}T00:00:00Z`));
  const monthToX = (m: number) => plotLeft + (Math.max(0, Math.min(48, m)) / 48) * plotW;

  const prices = rows.map((r) => r.close);
  const minP = prices.length > 0 ? Math.min(...prices) * 0.85 : 500;
  const maxP = prices.length > 0 ? Math.max(...prices) * 1.15 : 100_000;
  const logMinP = Math.log10(Math.max(1, minP));
  const logMaxP = Math.log10(Math.max(minP * 1.2, maxP));

  const priceToY = (p: number) =>
    plotBottom -
    ((Math.log10(Math.max(1, p)) - logMinP) / Math.max(1e-6, logMaxP - logMinP)) * plotH;

  const polyline = useMemo(
    () =>
      rows
        .map((r) => {
          const ms = Date.parse(`${r.date}T00:00:00Z`);
          const x = plotLeft + ((ms - minMs) / (maxMs - minMs)) * plotW;
          return `${x.toFixed(1)},${priceToY(r.close).toFixed(1)}`;
        })
        .join(' '),
    [rows, minMs, maxMs, logMinP, logMaxP],
  );

  const activeX = monthToX(currentMilestone.monthOffset);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/320] w-full max-h-[370px]">
          <svg
            viewBox="0 0 760 320"
            className="w-full h-full block select-none"
            role="img"
            aria-label="전체 투자 전략 통합 타임라인 차트"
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

            {/* Strategy Background Bands */}
            <rect
              x={monthToX(0)}
              y={plotTop}
              width={monthToX(18) - monthToX(0)}
              height={plotH}
              fill={VIS_COLORS.green.hex}
              fillOpacity={0.07}
            />
            <rect
              x={monthToX(18)}
              y={plotTop}
              width={monthToX(30) - monthToX(18)}
              height={plotH}
              fill={VIS_COLORS.red.hex}
              fillOpacity={0.08}
            />
            <rect
              x={monthToX(30)}
              y={plotTop}
              width={monthToX(48) - monthToX(30)}
              height={plotH}
              fill={VIS_COLORS.gold.hex}
              fillOpacity={0.07}
            />

            {/* Put Hedge & DCA Sub-windows */}
            <rect
              x={monthToX(18)}
              y={plotTop + 18}
              width={monthToX(30) - monthToX(18)}
              height={14}
              fill={VIS_COLORS.purple.hex}
              fillOpacity={0.22}
              stroke={VIS_COLORS.purple.hex}
              strokeOpacity={0.6}
            />
            <text
              x={(monthToX(18) + monthToX(30)) / 2}
              y={plotTop + 28}
              textAnchor="middle"
              fill={VIS_COLORS.purple.hex}
              fontSize="9.5"
            >
              풋옵션 1년 방어 (+18~30M)
            </text>

            <rect
              x={monthToX(24)}
              y={plotBottom - 18}
              width={monthToX(36) - monthToX(24)}
              height={14}
              fill={VIS_COLORS.gold.hex}
              fillOpacity={0.22}
              stroke={VIS_COLORS.gold.hex}
              strokeOpacity={0.7}
            />
            <text
              x={(monthToX(24) + monthToX(36)) / 2}
              y={plotBottom - 8}
              textAnchor="middle"
              fill={VIS_COLORS.gold.hex}
              fontSize="9.5"
            >
              적립매수 구간 (+24~36M)
            </text>

            {/* Y Axis */}
            {[0, 0.5, 1].map((f) => {
              const p = Math.pow(10, logMinP + f * (logMaxP - logMinP));
              const y = priceToY(p);
              return (
                <text
                  key={f}
                  x={plotLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={VIS_COLORS.gray.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  {fmtUsdCompact(p, 0)}
                </text>
              );
            })}

            {/* Price Curve */}
            <polyline
              points={polyline}
              fill="none"
              stroke={VIS_COLORS.white.hex}
              strokeWidth={1.6}
            />

            {/* Active Milestone Vertical Beam */}
            <line
              x1={activeX}
              y1={plotTop}
              x2={activeX}
              y2={plotBottom}
              stroke={currentMilestone.color}
              strokeWidth={2}
              filter={`url(#${getGlowFilterId(scopeId)})`}
            />

            {/* Bottom Timeline Track */}
            <line
              x1={plotLeft}
              y1={plotBottom + 32}
              x2={plotRight}
              y2={plotBottom + 32}
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={0.45}
            />

            {STRATEGY_MILESTONES.map((m, idx) => {
              const mx = monthToX(m.monthOffset);
              const isActive = idx === activeIdx;
              return (
                <g
                  key={m.step}
                  className="cursor-pointer"
                  onClick={() => onSelectMilestone(idx)}
                >
                  <circle cx={mx} cy={plotBottom + 32} r={12} fill="transparent" />
                  <circle
                    cx={mx}
                    cy={plotBottom + 32}
                    r={isActive ? 6 : 3.5}
                    fill={isActive ? m.color : VIS_SURFACES.stage}
                    stroke={m.color}
                    strokeWidth={1.5}
                    filter={isActive ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                  />
                  <text
                    x={mx}
                    y={plotBottom + 50}
                    textAnchor="middle"
                    fill={isActive ? m.color : VIS_COLORS.gray.hex}
                    fontSize="9"
                    className="font-mono-tabular"
                  >
                    #{m.step}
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
          </svg>
        </div>

        {/* Active Milestone Banner + Interactive 9-Step Strip */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <span className="font-semibold" style={{ color: currentMilestone.color }}>
                {currentMilestone.title}
              </span>
              <span className="text-slate-400"> · </span>
              <span className="text-slate-200">{currentMilestone.action}</span>
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-400">
              {activeSchedule.cycleLabel} · +{currentMilestone.monthOffset}개월 지점
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
            {STRATEGY_MILESTONES.map((m, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={m.step}
                  type="button"
                  onClick={() => onSelectMilestone(idx)}
                  className={`rounded border px-2 py-1.5 text-left text-[11px] cursor-pointer transition-colors ${
                    isActive
                      ? 'border-[#D6AD55] bg-[#141926] text-slate-100'
                      : 'border-slate-800/80 bg-[#090D16] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="font-mono-tabular text-[10px]" style={{ color: m.color }}>
                    #{m.step}
                  </div>
                  <div className="truncate font-medium">
                    {m.title.replace(/^\d+\.\s*/, '')}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
