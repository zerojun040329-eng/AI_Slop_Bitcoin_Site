import React, { useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { resolveVisColor, VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import {
  buildAlignedHalvingCycles,
  fmtPct,
  fmtUsdCompact,
} from './guideAnalytics';
import { GuideStageShell } from './GuideStageShell';

export const Step04AlignedCyclesStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s4-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const [valueMode, setValueMode] = useState<'normalized' | 'actual'>('normalized');
  const [yScale, setYScale] = useState<'log' | 'linear'>('log');
  const [visibleEpochs, setVisibleEpochs] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
  });
  const [highlightedEpoch, setHighlightedEpoch] = useState<number>(3);
  const [referenceEpoch, setReferenceEpoch] = useState<number | null>(null); // null = each cycle halving=100
  const [cursorMonth, setCursorMonth] = useState<number>(30);

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-md border border-slate-800 bg-[#090D16] p-0.5">
            <button
              type="button"
              onClick={() => setValueMode('normalized')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                valueMode === 'normalized'
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              정규화 (100 기준)
            </button>
            <button
              type="button"
              onClick={() => setValueMode('actual')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                valueMode === 'actual'
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              실제 가격 (USD)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setYScale((prev) => (prev === 'log' ? 'linear' : 'log'))}
            className="rounded-md border border-slate-700/80 bg-[#090D16] px-2.5 py-1 text-xs font-mono-tabular text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
          >
            Y축: {yScale === 'log' ? '로그' : '선형'}
          </button>
        </div>
      }
    >
      {(bundle) => (
        <Step04Content
          bundle={bundle}
          scopeId={scopeId}
          valueMode={valueMode}
          yScale={yScale}
          visibleEpochs={visibleEpochs}
          setVisibleEpochs={setVisibleEpochs}
          highlightedEpoch={highlightedEpoch}
          setHighlightedEpoch={setHighlightedEpoch}
          referenceEpoch={referenceEpoch}
          setReferenceEpoch={setReferenceEpoch}
          cursorMonth={cursorMonth}
          setCursorMonth={setCursorMonth}
        />
      )}
    </GuideStageShell>
  );
};

interface Step04ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  valueMode: 'normalized' | 'actual';
  yScale: 'log' | 'linear';
  visibleEpochs: Record<number, boolean>;
  setVisibleEpochs: React.Dispatch<React.SetStateAction<Record<number, boolean>>>;
  highlightedEpoch: number;
  setHighlightedEpoch: (ep: number) => void;
  referenceEpoch: number | null;
  setReferenceEpoch: (ep: number | null) => void;
  cursorMonth: number;
  setCursorMonth: (m: number) => void;
}

const Step04Content: React.FC<Step04ContentProps> = ({
  bundle,
  scopeId,
  valueMode,
  yScale,
  visibleEpochs,
  setVisibleEpochs,
  highlightedEpoch,
  setHighlightedEpoch,
  referenceEpoch,
  setReferenceEpoch,
  cursorMonth,
  setCursorMonth,
}) => {
  const cycles = useMemo(
    () => buildAlignedHalvingCycles(bundle.dataset.priceHistory, bundle.dataset.halvings),
    [bundle.dataset.priceHistory, bundle.dataset.halvings],
  );

  const activeCycles = cycles.filter((c) => visibleEpochs[c.epoch]);
  const refCycle =
    referenceEpoch !== null
      ? cycles.find((c) => c.epoch === referenceEpoch) ?? null
      : null;

  const getPointValue = (
    pt: { normalizedPrice: number; priceUsd: number },
    monthsElapsed: number,
  ): number => {
    if (valueMode === 'actual') return pt.priceUsd;
    if (!refCycle || refCycle.points.length === 0) return pt.normalizedPrice;
    let nearestRef = refCycle.points[0];
    let minDiff = Infinity;
    for (const rp of refCycle.points) {
      const diff = Math.abs(rp.monthsElapsed - monthsElapsed);
      if (diff < minDiff) {
        minDiff = diff;
        nearestRef = rp;
      }
    }
    return nearestRef.normalizedPrice > 0
      ? (pt.normalizedPrice / nearestRef.normalizedPrice) * 100
      : pt.normalizedPrice;
  };

  const allVals = useMemo(() => {
    const vals: number[] = [];
    for (const c of activeCycles) {
      for (const p of c.points) {
        vals.push(getPointValue(p, p.monthsElapsed));
      }
    }
    return vals.length > 0 ? vals : [50, 100, 1000];
  }, [activeCycles, valueMode, refCycle]);

  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);

  const plotLeft = 66;
  const plotRight = 708;
  const plotTop = 32;
  const plotBottom = 270;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const monthToX = (m: number) => plotLeft + (Math.max(0, Math.min(48, m)) / 48) * plotW;

  const minY = yScale === 'log' ? Math.max(0.1, rawMin * 0.75) : 0;
  const maxY = Math.max(minY * 1.2, rawMax * 1.15);

  const valToY = (v: number) => {
    if (yScale === 'linear') {
      return plotBottom - ((v - minY) / Math.max(1e-6, maxY - minY)) * plotH;
    }
    const lMin = Math.log10(minY);
    const lMax = Math.log10(maxY);
    return (
      plotBottom -
      ((Math.log10(Math.max(minY, v)) - lMin) / Math.max(1e-6, lMax - lMin)) * plotH
    );
  };

  const yTicks = useMemo(() => {
    if (yScale === 'linear') {
      return Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4);
    }
    const lMin = Math.log10(minY);
    const lMax = Math.log10(maxY);
    return Array.from({ length: 5 }, (_, i) => Math.pow(10, lMin + ((lMax - lMin) * i) / 4));
  }, [yScale, minY, maxY]);

  const cursorX = monthToX(cursorMonth);

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * 760;
    const m = Math.max(0, Math.min(48, ((svgX - plotLeft) / plotW) * 48));
    setCursorMonth(Math.round(m * 2) / 2);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/348] w-full max-h-[410px]">
          <svg
            viewBox="0 0 760 348"
            className="w-full h-full block select-none cursor-crosshair"
            onPointerDown={handleSvgPointer}
            onPointerMove={(e) => {
              if (e.buttons === 1) handleSvgPointer(e);
            }}
            role="img"
            aria-label="반감기 기준 0~48개월 정렬 사이클 비교 차트"
          >
            <SvgDefs scopeId={scopeId} />
            <rect x={0} y={0} width={760} height={348} fill={VIS_SURFACES.stage} />
            <rect
              x={plotLeft}
              y={plotTop}
              width={plotW}
              height={plotH}
              fill={`url(#${getGridPatternId(scopeId)})`}
            />

            {/* Y Grid */}
            {yTicks.map((val, idx) => {
              const y = valToY(val);
              return (
                <g key={idx}>
                  <line
                    x1={plotLeft}
                    y1={y}
                    x2={plotRight}
                    y2={y}
                    stroke={VIS_COLORS.gray.hex}
                    strokeOpacity={0.16}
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
                    {valueMode === 'actual'
                      ? fmtUsdCompact(val, 0)
                      : val >= 100
                        ? Math.round(val).toLocaleString()
                        : val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Baseline 100 line when normalized */}
            {valueMode === 'normalized' && (
              <line
                x1={plotLeft}
                y1={valToY(100)}
                x2={plotRight}
                y2={valToY(100)}
                stroke={VIS_COLORS.gray.hex}
                strokeOpacity={0.55}
                strokeDasharray="4 4"
              />
            )}

            {/* X Month Markers (0, 12, 18, 24, 30, 36, 48) */}
            {[0, 12, 18, 24, 30, 36, 48].map((m) => {
              const x = monthToX(m);
              return (
                <g key={m}>
                  <line
                    x1={x}
                    y1={plotTop}
                    x2={x}
                    y2={plotBottom}
                    stroke={VIS_COLORS.gray.hex}
                    strokeOpacity={m === 18 || m === 30 ? 0.35 : 0.14}
                    strokeDasharray={m === 18 || m === 30 ? '4 4' : undefined}
                  />
                  <text
                    x={x}
                    y={plotBottom + 16}
                    textAnchor="middle"
                    fill={VIS_COLORS.gray.hex}
                    fontSize="10"
                    className="font-mono-tabular"
                  >
                    +{m}M
                  </text>
                </g>
              );
            })}

            {/* Cycle Polylines (incomplete cycle stops naturally at its last real point) */}
            {activeCycles.map((c) => {
              const isHighlighted = highlightedEpoch === c.epoch;
              const colorHex = resolveVisColor(c.colorKey);
              const pts = c.points
                .map(
                  (p) =>
                    `${monthToX(p.monthsElapsed).toFixed(1)},${valToY(
                      getPointValue(p, p.monthsElapsed),
                    ).toFixed(1)}`,
                )
                .join(' ');
              const lastPt = c.points[c.points.length - 1];

              return (
                <g key={c.epoch}>
                  <polyline
                    points={pts}
                    fill="none"
                    stroke={colorHex}
                    strokeWidth={isHighlighted ? 2.4 : 1.3}
                    strokeOpacity={isHighlighted ? 1 : 0.6}
                    strokeDasharray={c.isIncomplete ? '6 3' : undefined}
                    filter={isHighlighted ? `url(#${getGlowFilterId(scopeId)})` : undefined}
                  />
                  {lastPt && c.isIncomplete && (
                    <circle
                      cx={monthToX(lastPt.monthsElapsed)}
                      cy={valToY(getPointValue(lastPt, lastPt.monthsElapsed))}
                      r={4}
                      fill={colorHex}
                    />
                  )}
                </g>
              );
            })}

            {/* Active Vertical Month Cursor */}
            <line
              x1={cursorX}
              y1={plotTop}
              x2={cursorX}
              y2={plotBottom}
              stroke={VIS_COLORS.gold.hex}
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

            {/* Bottom Aligned Strategy 3-Phase Band */}
            {[
              { s: 0, e: 18, label: '상승 구간 (0~18M)', color: VIS_COLORS.green.hex },
              { s: 18, e: 30, label: '하락 구간 (18~30M)', color: VIS_COLORS.red.hex },
              { s: 30, e: 48, label: '상승전환 구간 (30~48M)', color: VIS_COLORS.gold.hex },
            ].map((seg) => {
              const x1 = monthToX(seg.s);
              const x2 = monthToX(seg.e);
              return (
                <g key={seg.label}>
                  <rect
                    x={x1}
                    y={plotBottom + 28}
                    width={x2 - x1}
                    height={22}
                    fill={seg.color}
                    fillOpacity={0.14}
                    stroke={seg.color}
                    strokeOpacity={0.55}
                    strokeWidth={1}
                  />
                  <text
                    x={(x1 + x2) / 2}
                    y={plotBottom + 43}
                    textAnchor="middle"
                    fill={seg.color}
                    fontSize="10.5"
                    fontWeight={500}
                  >
                    {seg.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Controls Bar: Cycle Visibility, Highlight, Reference Cycle, Cursor Month */}
        <div className="border-t border-slate-800/80 bg-[#0A0F1A] px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {cycles.map((c) => {
                const visible = Boolean(visibleEpochs[c.epoch]);
                const isHighlight = highlightedEpoch === c.epoch;
                const hex = resolveVisColor(c.colorKey);
                return (
                  <div key={c.epoch} className="inline-flex items-center rounded border border-slate-800 bg-[#090D16] overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleEpochs((prev) => ({
                          ...prev,
                          [c.epoch]: !prev[c.epoch],
                        }))
                      }
                      className={`px-2 py-1 text-xs cursor-pointer transition-opacity ${
                        visible ? 'opacity-100 text-slate-200' : 'opacity-40 text-slate-500'
                      }`}
                    >
                      <span style={{ color: hex }}>● </span>
                      {c.label}
                      {c.isIncomplete ? ' (미완료)' : ''}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHighlightedEpoch(c.epoch)}
                      title="이 사이클 강조"
                      className={`border-l border-slate-800 px-1.5 py-1 text-[10px] cursor-pointer ${
                        isHighlight
                          ? 'bg-[#D6AD55]/15 text-[#D6AD55]'
                          : 'text-slate-500 hover:text-slate-200'
                      }`}
                    >
                      강조
                    </button>
                  </div>
                );
              })}
            </div>

            {valueMode === 'normalized' && (
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <span>비교 기준:</span>
                <select
                  value={referenceEpoch === null ? 'self' : String(referenceEpoch)}
                  onChange={(e) =>
                    setReferenceEpoch(
                      e.target.value === 'self' ? null : Number(e.target.value),
                    )
                  }
                  className="rounded border border-slate-700 bg-[#090D16] px-2 py-1 text-xs text-slate-200"
                >
                  <option value="self">각 반감기 당일 = 100</option>
                  {cycles.map((c) => (
                    <option key={c.epoch} value={c.epoch}>
                      {c.label} 대비 상대비율
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Month Scrubber + Live Cycle Values at Cursor */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="text-xs font-mono-tabular text-[#D6AD55] shrink-0">
              경과 +{cursorMonth.toFixed(1)}개월
            </span>
            <input
              type="range"
              min={0}
              max={48}
              step={0.5}
              value={cursorMonth}
              onChange={(e) => setCursorMonth(Number(e.target.value))}
              aria-label="반감기 이후 경과 개월 수"
              className="flex-1 min-w-[160px] accent-[#D6AD55] cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-[11px] font-mono-tabular">
            {activeCycles.map((c) => {
              const lastM = c.points[c.points.length - 1]?.monthsElapsed ?? 0;
              const hasAtCursor = cursorMonth <= lastM + 0.5;
              let nearest = c.points[0];
              let bestDiff = Infinity;
              for (const pt of c.points) {
                const d = Math.abs(pt.monthsElapsed - cursorMonth);
                if (d < bestDiff) {
                  bestDiff = d;
                  nearest = pt;
                }
              }
              const hex = resolveVisColor(c.colorKey);
              return (
                <div
                  key={c.epoch}
                  className="rounded border border-slate-800/80 bg-[#090D16] px-2.5 py-1.5"
                >
                  <div className="font-semibold" style={{ color: hex }}>
                    {c.label}
                  </div>
                  {hasAtCursor && nearest ? (
                    <div className="text-slate-200 mt-0.5">
                      {fmtUsdCompact(nearest.priceUsd, 0)} ({fmtPct(nearest.returnPct, true, 0)})
                    </div>
                  ) : (
                    <div className="text-slate-500 mt-0.5">데이터 미도래 (미래 구간)</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
