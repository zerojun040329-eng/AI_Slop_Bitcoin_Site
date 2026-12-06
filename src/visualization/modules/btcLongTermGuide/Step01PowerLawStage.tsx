import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import {
  calculatePowerLawPrice,
  evaluatePowerLawPoint,
  GENESIS_DATE_ISO,
} from '../../../utils/longTermAnalytics';
import { fmtPct, fmtUsdCompact } from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';

type AxisScaleMode = 'linear' | 'semi_log' | 'log_log';

const AXIS_OPTIONS: readonly { id: AxisScaleMode; label: string; hint: string }[] = [
  {
    id: 'linear',
    label: '선형 가격축',
    hint: '가격·시간 모두 선형 축 — 최근 상승 구간이 지배적으로 보이며 Power Law가 급격한 곡선으로 나타납니다.',
  },
  {
    id: 'semi_log',
    label: '로그 가격축',
    hint: '가격만 로그 변환 — 초기~현재의 비율 변화가 드러나지만 시간축이 선형이라 추세선은 완만한 곡선입니다.',
  },
  {
    id: 'log_log',
    label: '로그-로그 축',
    hint: '가격과 경과 일수 모두 로그 변환 — 거듭제곱 함수 P(d) = A·dᵇ가 기울기 5.690의 직선으로 정렬됩니다.',
  },
];

interface NormalizedPoint {
  date: string;
  days: number;
  close: number;
  trend: number;
  linX: number;
  logX: number;
  linY: number;
  logY: number;
}

export const Step01PowerLawStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s1-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [scaleMode, setScaleMode] = useState<AxisScaleMode>('linear');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Smooth morph parameters: xLogWeight (0 = linear days, 1 = log10 days), yLogWeight (0 = linear USD, 1 = log10 USD)
  const targetXWeight = scaleMode === 'log_log' ? 1 : 0;
  const targetYWeight = scaleMode === 'linear' ? 0 : 1;

  const [weights, setWeights] = useState<{ x: number; y: number }>({
    x: targetXWeight,
    y: targetYWeight,
  });
  const weightsRef = useRef(weights);
  weightsRef.current = weights;

  // Auto-cycle axis transformation when playback is playing unless user manually clicked
  const [manualOverride, setManualOverride] = useState(false);

  useEffect(() => {
    if (!stageProps.playback.playing || manualOverride) return;
    const sequence: AxisScaleMode[] = ['linear', 'semi_log', 'log_log'];
    const timer = window.setInterval(() => {
      setScaleMode((prev) => {
        const idx = sequence.indexOf(prev);
        const next = sequence[(idx + 1) % sequence.length];
        if (!stageProps.playback.loop && next === 'linear') {
          return prev;
        }
        return next;
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [stageProps.playback.playing, stageProps.playback.loop, manualOverride]);

  useEffect(() => {
    setManualOverride(false);
    setScaleMode('linear');
  }, [stageProps.playback.generation]);

  useEffect(() => {
    if (stageProps.playback.reducedMotion) {
      setWeights({ x: targetXWeight, y: targetYWeight });
      return;
    }
    const startX = weightsRef.current.x;
    const startY = weightsRef.current.y;
    if (Math.abs(startX - targetXWeight) < 0.001 && Math.abs(startY - targetYWeight) < 0.001) {
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const durationMs = 680;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setWeights({
        x: startX + (targetXWeight - startX) * eased,
        y: startY + (targetYWeight - startY) * eased,
      });
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [targetXWeight, targetYWeight, stageProps.playback.reducedMotion]);

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div
          role="tablist"
          aria-label="Power Law 축 변환 선택"
          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#090D16] p-0.5"
        >
          {AXIS_OPTIONS.map((opt) => {
            const active = scaleMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setManualOverride(true);
                  setScaleMode(opt.id);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-800 text-[#D6AD55]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      }
    >
      {(bundle) => (
        <Step01Content
          bundle={bundle}
          scopeId={scopeId}
          scaleMode={scaleMode}
          weights={weights}
          hoverIdx={hoverIdx}
          onHoverIdxChange={setHoverIdx}
        />
      )}
    </GuideStageShell>
  );
};

interface Step01ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  scaleMode: AxisScaleMode;
  weights: { x: number; y: number };
  hoverIdx: number | null;
  onHoverIdxChange: (idx: number | null) => void;
}

const Step01Content: React.FC<Step01ContentProps> = ({
  bundle,
  scopeId,
  scaleMode,
  weights,
  hoverIdx,
  onHoverIdxChange,
}) => {
  const { priceHistory } = bundle.dataset;
  const { powerLawSummary } = bundle;

  const validHistory = useMemo(
    () => priceHistory.filter((pt) => pt.close > 0 && pt.daysSinceGenesis > 0),
    [priceHistory],
  );

  const plotLeft = 64;
  const plotRight = 708;
  const plotTop = 34;
  const plotBottom = 304;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const minDays = validHistory[0]?.daysSinceGenesis ?? 561;
  const maxDays = validHistory[validHistory.length - 1]?.daysSinceGenesis ?? 6500;
  const logMinX = Math.log10(minDays);
  const logMaxX = Math.log10(maxDays);

  const maxPrice = useMemo(
    () =>
      Math.max(
        130_000,
        ...validHistory.map((pt) => pt.close),
        calculatePowerLawPrice(maxDays),
      ) * 1.08,
    [validHistory, maxDays],
  );
  const logMinY = Math.log10(0.05);
  const logMaxY = Math.log10(Math.max(250_000, maxPrice));

  const sampledPoints = useMemo<NormalizedPoint[]>(() => {
    const stride = validHistory.length > 1800 ? 4 : 1;
    const out: NormalizedPoint[] = [];
    for (let i = 0; i < validHistory.length; i += stride) {
      const pt = validHistory[i];
      const trend = calculatePowerLawPrice(pt.daysSinceGenesis);
      out.push({
        date: pt.date,
        days: pt.daysSinceGenesis,
        close: pt.close,
        trend,
        linX: (pt.daysSinceGenesis - minDays) / Math.max(1, maxDays - minDays),
        logX: (Math.log10(pt.daysSinceGenesis) - logMinX) / Math.max(1e-6, logMaxX - logMinX),
        linY: Math.min(1, Math.max(0, pt.close / maxPrice)),
        logY: Math.min(
          1,
          Math.max(0, (Math.log10(pt.close) - logMinY) / Math.max(1e-6, logMaxY - logMinY)),
        ),
      });
    }
    const last = validHistory[validHistory.length - 1];
    if (last && out[out.length - 1]?.date !== last.date) {
      out.push({
        date: last.date,
        days: last.daysSinceGenesis,
        close: last.close,
        trend: calculatePowerLawPrice(last.daysSinceGenesis),
        linX: 1,
        logX: 1,
        linY: Math.min(1, Math.max(0, last.close / maxPrice)),
        logY: Math.min(
          1,
          Math.max(0, (Math.log10(last.close) - logMinY) / Math.max(1e-6, logMaxY - logMinY)),
        ),
      });
    }
    return out;
  }, [validHistory, minDays, maxDays, logMinX, logMaxX, maxPrice, logMinY, logMaxY]);

  const trendSampled = useMemo(() => {
    const pts: Array<{ x: number; y: number }> = [];
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const d =
        weights.x > 0.5
          ? Math.pow(10, logMinX + t * (logMaxX - logMinX))
          : minDays + t * (maxDays - minDays);
      const p = calculatePowerLawPrice(d);
      const fx =
        ((d - minDays) / Math.max(1, maxDays - minDays)) * (1 - weights.x) +
        ((Math.log10(d) - logMinX) / Math.max(1e-6, logMaxX - logMinX)) * weights.x;
      const fyLin = Math.min(1.06, Math.max(0, p / maxPrice));
      const fyLog = Math.min(
        1.06,
        Math.max(0, (Math.log10(Math.max(0.01, p)) - logMinY) / Math.max(1e-6, logMaxY - logMinY)),
      );
      const fy = fyLin * (1 - weights.y) + fyLog * weights.y;
      pts.push({
        x: plotLeft + fx * plotW,
        y: plotBottom - fy * plotH,
      });
    }
    return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }, [weights, minDays, maxDays, logMinX, logMaxX, maxPrice, logMinY, logMaxY, plotLeft, plotW, plotBottom, plotH]);

  const pricePolyline = useMemo(
    () =>
      sampledPoints
        .map((pt) => {
          const fx = pt.linX * (1 - weights.x) + pt.logX * weights.x;
          const fy = pt.linY * (1 - weights.y) + pt.logY * weights.y;
          return `${(plotLeft + fx * plotW).toFixed(1)},${(plotBottom - fy * plotH).toFixed(1)}`;
        })
        .join(' '),
    [sampledPoints, weights, plotLeft, plotW, plotBottom, plotH],
  );

  const yAxisTicks =
    scaleMode === 'linear'
      ? [0, 30_000, 60_000, 90_000, 120_000]
      : [0.1, 1, 10, 100, 1_000, 10_000, 100_000];

  const xYears = [2011, 2013, 2015, 2018, 2021, 2024, 2026];
  const genesisMs = Date.UTC(2009, 0, 3);

  const activeOpt = AXIS_OPTIONS.find((o) => o.id === scaleMode) ?? AXIS_OPTIONS[0];
  const hoveredPoint =
    hoverIdx !== null ? sampledPoints[hoverIdx] ?? null : sampledPoints[sampledPoints.length - 1] ?? null;
  const hoveredEval = hoveredPoint
    ? evaluatePowerLawPoint(
        {
          date: hoveredPoint.date,
          daysSinceGenesis: hoveredPoint.days,
          close: hoveredPoint.close,
        },
        powerLawSummary.sigmaLog10,
      )
    : powerLawSummary.currentEval;

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 760;
    if (svgX < plotLeft || svgX > plotRight) return;
    const targetFrac = (svgX - plotLeft) / plotW;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < sampledPoints.length; i++) {
      const pt = sampledPoints[i];
      const fx = pt.linX * (1 - weights.x) + pt.logX * weights.x;
      const diff = Math.abs(fx - targetFrac);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    onHoverIdxChange(bestIdx);
  };

  return (
    <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
      <div className="aspect-[760/355] w-full max-h-[430px]">
        <svg
          viewBox="0 0 760 355"
          className="w-full h-full block select-none cursor-crosshair"
          onPointerMove={handleSvgPointer}
          onPointerDown={handleSvgPointer}
          onPointerLeave={() => onHoverIdxChange(null)}
          role="img"
          aria-label="비트코인 장기 가격 및 Power Law 축 변환 차트"
        >
          <SvgDefs scopeId={scopeId} />
          <defs>
            <clipPath id={`${scopeId}-clip`}>
              <rect x={plotLeft} y={plotTop} width={plotW} height={plotH} />
            </clipPath>
          </defs>

          <rect x={0} y={0} width={760} height={355} fill={VIS_SURFACES.stage} />
          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotH}
            fill={`url(#${getGridPatternId(scopeId)})`}
          />

          {/* Y Grid & Ticks */}
          {yAxisTicks.map((val) => {
            const fyLin = val / maxPrice;
            const fyLog =
              (Math.log10(Math.max(0.01, val)) - logMinY) /
              Math.max(1e-6, logMaxY - logMinY);
            const fy = fyLin * (1 - weights.y) + fyLog * weights.y;
            const y = plotBottom - fy * plotH;
            if (y < plotTop + 4 || y > plotBottom + 2) return null;
            return (
              <g key={`y-${val}`}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke={VIS_COLORS.gray.hex}
                  strokeOpacity={0.18}
                  strokeWidth={1}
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
                  {fmtUsdCompact(val, val < 1 ? 1 : 0)}
                </text>
              </g>
            );
          })}

          {/* X Year Ticks */}
          {xYears.map((yr) => {
            const d = Math.round((Date.UTC(yr, 0, 1) - genesisMs) / 86_400_000);
            if (d < minDays || d > maxDays) return null;
            const fx =
              ((d - minDays) / Math.max(1, maxDays - minDays)) * (1 - weights.x) +
              ((Math.log10(d) - logMinX) / Math.max(1e-6, logMaxX - logMinX)) * weights.x;
            const x = plotLeft + fx * plotW;
            return (
              <g key={yr}>
                <line
                  x1={x}
                  y1={plotTop}
                  x2={x}
                  y2={plotBottom}
                  stroke={VIS_COLORS.gray.hex}
                  strokeOpacity={0.14}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={plotBottom + 18}
                  textAnchor="middle"
                  fill={VIS_COLORS.gray.hex}
                  fontSize="10"
                  className="font-mono-tabular"
                >
                  {yr}
                </text>
              </g>
            );
          })}

          {/* Axes Frame */}
          <rect
            x={plotLeft}
            y={plotTop}
            width={plotW}
            height={plotH}
            fill="none"
            stroke={VIS_COLORS.gray.hex}
            strokeOpacity={0.35}
            strokeWidth={1}
          />

          <g clipPath={`url(#${scopeId}-clip)`}>
            {/* Glowing Gold Power Law Trendline */}
            <polyline
              points={trendSampled}
              fill="none"
              stroke={VIS_COLORS.gold.hex}
              strokeWidth={3.5}
              strokeOpacity={0.25}
              filter={`url(#${getGlowFilterId(scopeId)})`}
            />
            <polyline
              points={trendSampled}
              fill="none"
              stroke={VIS_COLORS.gold.hex}
              strokeWidth={2}
              strokeDasharray="6 4"
              filter={`url(#${getGlowFilterId(scopeId)})`}
            />

            {/* Real BTC Daily Close Curve */}
            <polyline
              points={pricePolyline}
              fill="none"
              stroke={VIS_COLORS.white.hex}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />

            {/* Highlighted Point */}
            {hoveredPoint && (
              <g>
                {(() => {
                  const fx = hoveredPoint.linX * (1 - weights.x) + hoveredPoint.logX * weights.x;
                  const fy = hoveredPoint.linY * (1 - weights.y) + hoveredPoint.logY * weights.y;
                  const cx = plotLeft + fx * plotW;
                  const cy = plotBottom - fy * plotH;
                  return (
                    <>
                      <line
                        x1={cx}
                        y1={plotTop}
                        x2={cx}
                        y2={plotBottom}
                        stroke={VIS_COLORS.gold.hex}
                        strokeOpacity={0.45}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={4.5}
                        fill={VIS_SURFACES.stage}
                        stroke={VIS_COLORS.gold.hex}
                        strokeWidth={2}
                        filter={`url(#${getGlowFilterId(scopeId)})`}
                      />
                    </>
                  );
                })()}
              </g>
            )}
          </g>

          {/* Formula Legend (subtle, small font) */}
          <text
            x={plotLeft + 10}
            y={plotTop + 18}
            fill={VIS_COLORS.gold.hex}
            fontSize="11"
            className="font-mono-tabular"
          >
            P(d) = 3.096 × 10⁻¹⁷ × d⁵·⁶⁹⁰
          </text>
          <text
            x={plotLeft + 10}
            y={plotTop + 34}
            fill={VIS_COLORS.gray.hex}
            fontSize="10"
            className="font-mono-tabular"
          >
            {scaleMode === 'log_log'
              ? 'log₁₀ P(d) = log₁₀(A) + 5.690 · log₁₀(d) → 직선 형태'
              : '실제 일봉(흰색) · Power Law 추세(금색 점선)'}
          </text>
        </svg>
      </div>

      {/* Bottom Mathematical & Model Definition Strip */}
      <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
        <div className="text-slate-300">{activeOpt.hint}</div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-slate-400 shrink-0">
          <span>{hoveredEval.date}</span>
          <span aria-hidden="true">·</span>
          <span>d = {hoveredEval.daysSinceGenesis.toLocaleString()}일</span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-100">
            실제 {fmtUsdCompact(hoveredEval.price, hoveredEval.price < 10 ? 2 : 0)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#D6AD55]">
            추세 {fmtUsdCompact(hoveredEval.trendPrice, hoveredEval.trendPrice < 10 ? 2 : 0)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#56B4D3]">
            {fmtPct(hoveredEval.pctFromTrend * 100, true, 1)}
          </span>
        </div>
      </div>

      <div className="border-t border-slate-800/60 bg-[#090D16] px-4 py-2 text-[11px] text-slate-500 font-mono-tabular">
        모델 정의: d = Genesis({GENESIS_DATE_ISO}) 이후 경과 일수 · 가격 단위: USD · 적용 범위: {validHistory[0]?.date} ~ {validHistory[validHistory.length - 1]?.date} (Coin Metrics 일봉)
      </div>
    </div>
  );
};
