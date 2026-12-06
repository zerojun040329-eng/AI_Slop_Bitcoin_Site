import React, { useMemo, useState } from 'react';
import type {
  DatAggregateFlowPoint,
  DatCompanyDetail,
  DatCompanySummary,
  DatDailyValuationPoint,
  DatPeerHolding,
  DatQuarterlyPoint,
  DatStressScenario,
} from '../../types/dat';

export function formatBtc(val: number | null | undefined, digits = 0): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return `${val.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} BTC`;
}

export function formatUsdCompact(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatUsdExact(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return `${val < 0 ? '-' : ''}$${Math.abs(val).toLocaleString('en-US', {
    maximumFractionDigits: 0,
  })}`;
}

export function formatPct(val: number | null | undefined, digits = 1, showPlus = true): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  const prefix = showPlus && val > 0 ? '+' : '';
  return `${prefix}${val.toFixed(digits)}%`;
}

export function formatMultiple(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return `${val.toFixed(2)}x`;
}

const CHART_W = 560;
const CHART_H = 220;
const PAD = { top: 18, right: 20, bottom: 30, left: 56 };

/* ------------------------------------------------------------------ */
/* 4-1. Market Overview Charts                                        */
/* ------------------------------------------------------------------ */

export const DatHoldingsTrendChart: React.FC<{
  series: DatAggregateFlowPoint[];
}> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        분기 보유량 공시 데이터가 없습니다.
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const maxBtc = Math.max(...series.map((d) => d.trackedTotalBtc), 1);
  const minBtc = Math.min(...series.map((d) => d.trackedTotalBtc)) * 0.85;
  const span = Math.max(maxBtc - minBtc, 1);

  const getX = (i: number) =>
    series.length === 1
      ? PAD.left + innerW / 2
      : PAD.left + (i / (series.length - 1)) * innerW;
  const getY = (v: number) => PAD.top + innerH - ((v - minBtc) / span) * innerH;

  const linePath = series
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.trackedTotalBtc).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${getX(series.length - 1).toFixed(1)} ${(PAD.top + innerH).toFixed(1)} L ${getX(0).toFixed(1)} ${(PAD.top + innerH).toFixed(1)} Z`;

  const yTicks = [minBtc, minBtc + span * 0.5, maxBtc];
  const hovered = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
        <defs>
          <linearGradient id="datHoldingsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EA580C" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {yTicks.map((tv, idx) => {
          const y = getY(tv);
          return (
            <g key={idx}>
              <line
                x1={PAD.left}
                x2={CHART_W - PAD.right}
                y1={y}
                y2={y}
                stroke="var(--chart-grid)"
                strokeDasharray="3 3"
              />
              <text
                x={PAD.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
              >
                {`${Math.round(tv / 1000)}K`}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#datHoldingsFill)" />
        <path d={linePath} fill="none" stroke="#EA580C" strokeWidth={2.2} />

        {series.map((pt, i) => {
          const cx = getX(i);
          const cy = getY(pt.trackedTotalBtc);
          return (
            <g key={pt.quarterLabel}>
              <circle
                cx={cx}
                cy={cy}
                r={hoverIdx === i ? 4.5 : 3}
                fill={hoverIdx === i ? 'var(--chart-ink)' : '#EA580C'}
                stroke="var(--chart-dot-stroke)"
                strokeWidth={1.5}
              />
              <text
                x={cx}
                y={CHART_H - 10}
                textAnchor="middle"
                className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
              >
                {pt.quarterLabel.replace('20', "'")}
              </text>
              <rect
                x={cx - innerW / Math.max(series.length * 2, 2)}
                y={PAD.top}
                width={innerW / Math.max(series.length, 1)}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && hoverIdx !== null && (
        <div className="pointer-events-none absolute top-2 right-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-[11px] shadow-sm">
          <div className="font-semibold text-neutral-950 dark:text-neutral-50">{hovered.quarterLabel}</div>
          <div className="font-mono-tabular text-orange-600 dark:text-orange-500">
            {formatBtc(hovered.trackedTotalBtc)}
          </div>
          <div className="text-neutral-500 dark:text-neutral-400 font-mono-tabular">
            공시 {hovered.disclosedCompaniesCount}개사 합산
          </div>
        </div>
      )}
    </div>
  );
};

export const DatShareBreakdownChart: React.FC<{
  companies: DatCompanySummary[];
  topHolders: DatPeerHolding[];
}> = ({ companies, topHolders }) => {
  const items = useMemo(() => {
    if (topHolders.length > 0) {
      return topHolders.slice(0, 7).map((h) => ({
        label: h.name,
        btc: h.btcHoldings,
        sharePct: h.shareOfCorporateBtcPct,
        isFocus: companies.some(
          (c) =>
            c.ticker.split('.')[0].toUpperCase() === h.symbol.split('.')[0].toUpperCase() ||
            c.name.toLowerCase() === h.name.toLowerCase(),
        ),
      }));
    }
    const sum = companies.reduce((acc, c) => acc + (c.btcHoldings ?? 0), 0) || 1;
    return companies
      .filter((c) => (c.btcHoldings ?? 0) > 0)
      .map((c) => ({
        label: `${c.shortName} (${c.ticker})`,
        btc: c.btcHoldings ?? 0,
        sharePct: ((c.btcHoldings ?? 0) / sum) * 100,
        isFocus: true,
      }));
  }, [companies, topHolders]);

  const maxBtc = Math.max(...items.map((x) => x.btc), 1);

  return (
    <div className="space-y-2.5 pt-1">
      {items.map((item) => {
        const wPct = Math.max((item.btc / maxBtc) * 100, 2);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`truncate font-medium ${
                  item.isFocus ? 'text-neutral-950 dark:text-neutral-50' : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {item.label}
              </span>
              <span className="font-mono-tabular text-neutral-700 dark:text-neutral-300 shrink-0 ml-2">
                {item.btc.toLocaleString('en-US', { maximumFractionDigits: 0 })} BTC (
                {item.sharePct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
              <div
                className={`h-full rounded-sm ${item.isFocus ? 'bg-orange-600' : 'bg-neutral-400 dark:bg-neutral-500'}`}
                style={{ width: `${wPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DatNetFlowChart: React.FC<{
  series: DatAggregateFlowPoint[];
}> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const valid = series.filter((s) => s.trackedNetFlowBtc !== null);
  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        순매수 변동 비교 데이터가 부족합니다.
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const vals = valid.map((s) => s.trackedNetFlowBtc ?? 0);
  const maxAbs = Math.max(...vals.map((v) => Math.abs(v)), 1);
  const hasNeg = vals.some((v) => v < 0);
  const minV = hasNeg ? -maxAbs : 0;
  const maxV = maxAbs;
  const span = Math.max(maxV - minV, 1);

  const getY = (v: number) => PAD.top + innerH - ((v - minV) / span) * innerH;
  const zeroY = getY(0);
  const barW = Math.min(44, (innerW / valid.length) * 0.56);

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
        <line x1={PAD.left} x2={CHART_W - PAD.right} y1={zeroY} y2={zeroY} stroke="var(--border-strong)" />
        {[minV, (minV + maxV) / 2, maxV].map((tv, idx) => (
          <text
            key={idx}
            x={PAD.left - 8}
            y={getY(tv) + 3}
            textAnchor="end"
            className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
          >
            {`${tv >= 0 ? '+' : ''}${Math.round(tv / 1000)}K`}
          </text>
        ))}

        {valid.map((pt, i) => {
          const val = pt.trackedNetFlowBtc ?? 0;
          const cx = PAD.left + ((i + 0.5) / valid.length) * innerW;
          const yTop = val >= 0 ? getY(val) : zeroY;
          const h = Math.max(Math.abs(getY(val) - zeroY), 2);
          return (
            <g
              key={pt.quarterLabel}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <rect
                x={cx - barW / 2}
                y={yTop}
                width={barW}
                height={h}
                rx={2}
                fill={val >= 0 ? (hoverIdx === i ? '#C2410C' : '#EA580C') : 'var(--chart-axis)'}
              />
              <text
                x={cx}
                y={CHART_H - 10}
                textAnchor="middle"
                className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
              >
                {pt.quarterLabel.replace('20', "'")}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && valid[hoverIdx] && (
        <div className="pointer-events-none absolute top-2 right-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-[11px] shadow-sm">
          <div className="font-semibold text-neutral-950 dark:text-neutral-50">{valid[hoverIdx].quarterLabel}</div>
          <div className="font-mono-tabular text-orange-600 dark:text-orange-500">
            {(valid[hoverIdx].trackedNetFlowBtc ?? 0) >= 0 ? '+' : ''}
            {formatBtc(valid[hoverIdx].trackedNetFlowBtc)}
          </div>
        </div>
      )}
    </div>
  );
};

export const DatFlowVsPriceChart: React.FC<{
  series: DatAggregateFlowPoint[];
}> = ({ series }) => {
  const valid = series.filter(
    (s) => s.trackedNetFlowBtc !== null && s.btcPriceAtQuarterEnd !== null,
  );
  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        BTC 가격 비교 시계열이 부족합니다.
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const maxFlow = Math.max(...valid.map((s) => Math.abs(s.trackedNetFlowBtc ?? 0)), 1);
  const prices = valid.map((s) => s.btcPriceAtQuarterEnd ?? 0);
  const minP = Math.min(...prices) * 0.9;
  const maxP = Math.max(...prices) * 1.05;
  const spanP = Math.max(maxP - minP, 1);
  const barW = Math.min(36, (innerW / valid.length) * 0.45);

  const getX = (i: number) => PAD.left + ((i + 0.5) / valid.length) * innerW;
  const getBarH = (v: number) => (Math.max(v, 0) / maxFlow) * (innerH * 0.72);
  const getPriceY = (p: number) => PAD.top + innerH - ((p - minP) / spanP) * innerH;

  const pricePath = valid
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getPriceY(pt.btcPriceAtQuarterEnd!).toFixed(1)}`)
    .join(' ');

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={PAD.top + innerH}
        y2={PAD.top + innerH}
        stroke="var(--chart-grid)"
      />
      {[minP, (minP + maxP) / 2, maxP].map((p, i) => (
        <text
          key={i}
          x={PAD.left - 8}
          y={getPriceY(p) + 3}
          textAnchor="end"
          className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
        >
          {`$${Math.round(p / 1000)}K`}
        </text>
      ))}
      {valid.map((pt, i) => {
        const cx = getX(i);
        const h = getBarH(pt.trackedNetFlowBtc ?? 0);
        return (
          <g key={pt.quarterLabel}>
            <rect
              x={cx - barW / 2}
              y={PAD.top + innerH - h}
              width={barW}
              height={Math.max(h, 2)}
              rx={2}
              fill="#FDBA74"
              fillOpacity={0.85}
            />
            <text
              x={cx}
              y={CHART_H - 10}
              textAnchor="middle"
              className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
            >
              {pt.quarterLabel.replace('20', "'")}
            </text>
          </g>
        );
      })}
      <path d={pricePath} fill="none" stroke="var(--chart-ink)" strokeWidth={2} />
      {valid.map((pt, i) => (
        <circle
          key={pt.quarterLabel}
          cx={getX(i)}
          cy={getPriceY(pt.btcPriceAtQuarterEnd!)}
          r={3}
          fill="var(--chart-ink)"
          stroke="var(--chart-dot-stroke)"
          strokeWidth={1.2}
        />
      ))}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* 4-3. Valuation Charts                                              */
/* ------------------------------------------------------------------ */

export const DatMnavCompareChart: React.FC<{
  companies: DatCompanySummary[];
}> = ({ companies }) => {
  const valid = companies.filter((c) => c.basicMnav !== null || c.adjustedMnav !== null);
  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        mNAV 비교 데이터가 없습니다.
      </div>
    );
  }

  const maxVal = Math.max(
    ...valid.flatMap((c) => [c.basicMnav ?? 0, c.adjustedMnav ?? 0]),
    1.5,
  );
  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const getY = (v: number) => PAD.top + innerH - (v / (maxVal * 1.1)) * innerH;
  const ref1x = getY(1);

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={ref1x}
        y2={ref1x}
        stroke="var(--chart-zero)"
        strokeDasharray="4 4"
      />
      <text
        x={CHART_W - PAD.right}
        y={ref1x - 4}
        textAnchor="end"
        className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
      >
        1.0x Parity
      </text>
      {[0, 1, maxVal].map((tv, idx) => (
        <text
          key={idx}
          x={PAD.left - 8}
          y={getY(tv) + 3}
          textAnchor="end"
          className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
        >
          {`${tv.toFixed(1)}x`}
        </text>
      ))}
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={PAD.top + innerH}
        y2={PAD.top + innerH}
        stroke="var(--chart-grid)"
      />

      {valid.map((c, i) => {
        const cx = PAD.left + ((i + 0.5) / valid.length) * innerW;
        const barW = 24;
        const basicH = Math.max(PAD.top + innerH - getY(c.basicMnav ?? 0), 2);
        const adjH = Math.max(PAD.top + innerH - getY(c.adjustedMnav ?? 0), 2);
        return (
          <g key={c.id}>
            {c.basicMnav !== null && (
              <>
                <rect
                  x={cx - barW - 2}
                  y={getY(c.basicMnav)}
                  width={barW}
                  height={basicH}
                  rx={2}
                  fill="var(--chart-ink)"
                />
                <text
                  x={cx - barW / 2 - 2}
                  y={getY(c.basicMnav) - 4}
                  textAnchor="middle"
                  className="fill-neutral-900 dark:fill-neutral-100 text-[10px] font-mono-tabular font-semibold"
                >
                  {c.basicMnav.toFixed(2)}x
                </text>
              </>
            )}
            {c.adjustedMnav !== null && (
              <>
                <rect
                  x={cx + 2}
                  y={getY(c.adjustedMnav)}
                  width={barW}
                  height={adjH}
                  rx={2}
                  fill="#EA580C"
                />
                <text
                  x={cx + barW / 2 + 2}
                  y={getY(c.adjustedMnav) - 4}
                  textAnchor="middle"
                  className="fill-orange-600 dark:fill-orange-500 text-[10px] font-mono-tabular font-semibold"
                >
                  {c.adjustedMnav.toFixed(2)}x
                </text>
              </>
            )}
            <text
              x={cx}
              y={CHART_H - 10}
              textAnchor="middle"
              className="fill-neutral-700 dark:fill-neutral-300 text-[11px] font-medium"
            >
              {c.shortName}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const DatMnavHistoryChart: React.FC<{
  series: DatDailyValuationPoint[];
}> = ({ series }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const valid = series.filter((d) => d.basicMnav !== null);
  if (valid.length < 2) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        일별 mNAV 추이 데이터가 부족합니다 (분기 BTC 보유량 공시 필요).
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const allVals = valid.flatMap((d) =>
    [d.basicMnav, d.adjustedMnav].filter((x): x is number => x !== null),
  );
  const minV = Math.min(...allVals, 0.8) * 0.9;
  const maxV = Math.max(...allVals, 1.2) * 1.05;
  const span = Math.max(maxV - minV, 0.2);

  const getX = (i: number) => PAD.left + (i / (valid.length - 1)) * innerW;
  const getY = (v: number) => PAD.top + innerH - ((v - minV) / span) * innerH;

  const basicPath = valid
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.basicMnav!).toFixed(1)}`)
    .join(' ');
  const adjValid = valid.filter((d) => d.adjustedMnav !== null);
  const adjPath =
    adjValid.length > 1
      ? valid
          .map((pt, i) =>
            pt.adjustedMnav !== null
              ? `${i === 0 || valid[i - 1].adjustedMnav === null ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.adjustedMnav).toFixed(1)}`
              : '',
          )
          .filter(Boolean)
          .join(' ')
      : '';

  const hovered = hoverIdx !== null ? valid[hoverIdx] : null;
  const ref1y = getY(1);

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className="w-full h-[220px] overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * CHART_W - PAD.left;
          const idx = Math.min(
            valid.length - 1,
            Math.max(0, Math.round((relX / innerW) * (valid.length - 1))),
          );
          setHoverIdx(idx);
        }}
      >
        {ref1y >= PAD.top && ref1y <= PAD.top + innerH && (
          <line
            x1={PAD.left}
            x2={CHART_W - PAD.right}
            y1={ref1y}
            y2={ref1y}
            stroke="var(--border-strong)"
            strokeDasharray="4 4"
          />
        )}
        {[minV, (minV + maxV) / 2, maxV].map((v, i) => (
          <text
            key={i}
            x={PAD.left - 8}
            y={getY(v) + 3}
            textAnchor="end"
            className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
          >
            {`${v.toFixed(2)}x`}
          </text>
        ))}

        {adjPath && <path d={adjPath} fill="none" stroke="#EA580C" strokeWidth={1.8} />}
        <path d={basicPath} fill="none" stroke="var(--chart-ink)" strokeWidth={1.8} />

        {[0, Math.floor(valid.length / 2), valid.length - 1].map((idx) => (
          <text
            key={idx}
            x={getX(idx)}
            y={CHART_H - 10}
            textAnchor="middle"
            className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
          >
            {valid[idx].date.slice(2, 7)}
          </text>
        ))}

        {hoverIdx !== null && hovered && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={PAD.top}
            y2={PAD.top + innerH}
            stroke="var(--chart-zero)"
            strokeDasharray="2 2"
          />
        )}
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute top-2 right-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-[11px] shadow-sm">
          <div className="font-mono-tabular font-semibold text-neutral-950 dark:text-neutral-50">{hovered.date}</div>
          <div className="font-mono-tabular text-neutral-700 dark:text-neutral-300">
            기본 mNAV: {formatMultiple(hovered.basicMnav)}
          </div>
          <div className="font-mono-tabular text-orange-600 dark:text-orange-500">
            조정 mNAV: {formatMultiple(hovered.adjustedMnav)}
          </div>
        </div>
      )}
    </div>
  );
};

export const DatBtcVsStockChart: React.FC<{
  series: DatDailyValuationPoint[];
  ticker: string;
}> = ({ series, ticker }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (series.length < 2) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        주가 · BTC 비교 데이터가 부족합니다.
      </div>
    );
  }

  const baseStock = series[0].stockPriceUsd || 1;
  const baseBtc = series[0].btcPriceUsd || 1;
  const norm = series.map((d) => ({
    date: d.date,
    stockIdx: (d.stockPriceUsd / baseStock) * 100,
    btcIdx: (d.btcPriceUsd / baseBtc) * 100,
    stockPriceUsd: d.stockPriceUsd,
    btcPriceUsd: d.btcPriceUsd,
  }));

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const minV = Math.min(...norm.flatMap((n) => [n.stockIdx, n.btcIdx])) * 0.94;
  const maxV = Math.max(...norm.flatMap((n) => [n.stockIdx, n.btcIdx])) * 1.04;
  const span = Math.max(maxV - minV, 1);

  const getX = (i: number) => PAD.left + (i / (norm.length - 1)) * innerW;
  const getY = (v: number) => PAD.top + innerH - ((v - minV) / span) * innerH;

  const btcPath = norm
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.btcIdx).toFixed(1)}`)
    .join(' ');
  const stockPath = norm
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.stockIdx).toFixed(1)}`)
    .join(' ');

  const hovered = hoverIdx !== null ? norm[hoverIdx] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className="w-full h-[220px] overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * CHART_W - PAD.left;
          const idx = Math.min(
            norm.length - 1,
            Math.max(0, Math.round((relX / innerW) * (norm.length - 1))),
          );
          setHoverIdx(idx);
        }}
      >
        {[minV, 100, maxV].map((v, i) => (
          <g key={i}>
            <line
              x1={PAD.left}
              x2={CHART_W - PAD.right}
              y1={getY(v)}
              y2={getY(v)}
              stroke="var(--chart-grid-subtle)"
              strokeDasharray={Math.abs(v - 100) < 0.1 ? '4 4' : undefined}
            />
            <text
              x={PAD.left - 8}
              y={getY(v) + 3}
              textAnchor="end"
              className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
            >
              {v.toFixed(0)}
            </text>
          </g>
        ))}

        <path d={btcPath} fill="none" stroke="var(--chart-ink)" strokeWidth={1.7} />
        <path d={stockPath} fill="none" stroke="#EA580C" strokeWidth={2} />

        {[0, Math.floor(norm.length / 2), norm.length - 1].map((idx) => (
          <text
            key={idx}
            x={getX(idx)}
            y={CHART_H - 10}
            textAnchor="middle"
            className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
          >
            {norm[idx].date.slice(2, 7)}
          </text>
        ))}

        {hoverIdx !== null && hovered && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={PAD.top}
            y2={PAD.top + innerH}
            stroke="var(--chart-zero)"
            strokeDasharray="2 2"
          />
        )}
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute top-2 right-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-[11px] shadow-sm">
          <div className="font-mono-tabular font-semibold text-neutral-950 dark:text-neutral-50">{hovered.date}</div>
          <div className="font-mono-tabular text-orange-600 dark:text-orange-500">
            {ticker}: {hovered.stockIdx.toFixed(1)} (${hovered.stockPriceUsd.toFixed(2)})
          </div>
          <div className="font-mono-tabular text-neutral-700 dark:text-neutral-300">
            BTC: {hovered.btcIdx.toFixed(1)} (${Math.round(hovered.btcPriceUsd).toLocaleString()})
          </div>
        </div>
      )}
    </div>
  );
};

export const DatRegimePremiumChart: React.FC<{
  companies: DatCompanySummary[];
  detailsById: Record<string, DatCompanyDetail>;
}> = ({ companies, detailsById }) => {
  const valid = companies.filter((c) => {
    const st = detailsById[c.id]?.regimeStats;
    return st && (st.bullAvgMnav !== null || st.bearAvgMnav !== null);
  });

  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        상승장 · 하락장 국면별 mNAV 통계가 부족합니다.
      </div>
    );
  }

  const maxV = Math.max(
    ...valid.flatMap((c) => {
      const st = detailsById[c.id].regimeStats;
      return [st.bullAvgMnav ?? 0, st.bearAvgMnav ?? 0];
    }),
    1.5,
  );
  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const getY = (v: number) => PAD.top + innerH - (v / (maxV * 1.1)) * innerH;

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={PAD.top + innerH}
        y2={PAD.top + innerH}
        stroke="var(--chart-grid)"
      />
      {[0, 1, maxV].map((v, i) => (
        <text
          key={i}
          x={PAD.left - 8}
          y={getY(v) + 3}
          textAnchor="end"
          className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
        >
          {`${v.toFixed(1)}x`}
        </text>
      ))}
      {valid.map((c, i) => {
        const st = detailsById[c.id].regimeStats;
        const cx = PAD.left + ((i + 0.5) / valid.length) * innerW;
        const barW = 24;
        return (
          <g key={c.id}>
            {st.bullAvgMnav !== null && (
              <>
                <rect
                  x={cx - barW - 2}
                  y={getY(st.bullAvgMnav)}
                  width={barW}
                  height={Math.max(PAD.top + innerH - getY(st.bullAvgMnav), 2)}
                  rx={2}
                  fill="#EA580C"
                />
                <text
                  x={cx - barW / 2 - 2}
                  y={getY(st.bullAvgMnav) - 4}
                  textAnchor="middle"
                  className="fill-orange-600 dark:fill-orange-500 text-[10px] font-mono-tabular font-semibold"
                >
                  {st.bullAvgMnav.toFixed(2)}x
                </text>
              </>
            )}
            {st.bearAvgMnav !== null && (
              <>
                <rect
                  x={cx + 2}
                  y={getY(st.bearAvgMnav)}
                  width={barW}
                  height={Math.max(PAD.top + innerH - getY(st.bearAvgMnav), 2)}
                  rx={2}
                  fill="var(--chart-axis)"
                />
                <text
                  x={cx + barW / 2 + 2}
                  y={getY(st.bearAvgMnav) - 4}
                  textAnchor="middle"
                  className="fill-neutral-600 dark:fill-neutral-400 text-[10px] font-mono-tabular font-semibold"
                >
                  {st.bearAvgMnav.toFixed(2)}x
                </text>
              </>
            )}
            <text
              x={cx}
              y={CHART_H - 10}
              textAnchor="middle"
              className="fill-neutral-700 dark:fill-neutral-300 text-[11px] font-medium"
            >
              {c.shortName}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* 4-4. Capital Structure & Stress Test Charts                        */
/* ------------------------------------------------------------------ */

export const DatAssetVsLiabilityChart: React.FC<{
  companies: DatCompanySummary[];
}> = ({ companies }) => {
  const maxVal = Math.max(
    ...companies.map((c) => Math.max(c.btcValuationUsd ?? 0, c.debtAndPreferredUsd ?? 0)),
    1,
  );

  return (
    <div className="space-y-3 pt-1">
      {companies.map((c) => {
        const navW = Math.min(100, ((c.btcValuationUsd ?? 0) / maxVal) * 100);
        const debtW = Math.min(100, ((c.totalDebtUsd ?? 0) / maxVal) * 100);
        const prefW = Math.min(100, ((c.preferredStockUsd ?? 0) / maxVal) * 100);
        return (
          <div key={c.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">{c.shortName}</span>
              <span className="font-mono-tabular text-neutral-600 dark:text-neutral-400">
                NAV {formatUsdCompact(c.btcValuationUsd)} · 부채·우선주{' '}
                {formatUsdCompact(c.debtAndPreferredUsd)}
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <div className="h-full bg-orange-600" style={{ width: `${navW}%` }} />
              </div>
              <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-neutral-800 flex overflow-hidden">
                <div className="h-full bg-neutral-900 dark:bg-neutral-100" style={{ width: `${debtW}%` }} />
                <div className="h-full bg-neutral-400 dark:bg-neutral-500" style={{ width: `${prefW}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DatCapitalRaiseChart: React.FC<{
  quarters: DatQuarterlyPoint[];
}> = ({ quarters }) => {
  const valid = quarters.filter(
    (q) =>
      q.equityIssuanceUsd !== null ||
      q.debtIssuanceUsd !== null ||
      q.preferredIssuanceUsd !== null,
  );
  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        분기별 자본조달 공시(주식·부채·우선주 발행)가 없습니다.
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const totals = valid.map(
    (q) =>
      Math.max(0, q.equityIssuanceUsd ?? 0) +
      Math.max(0, q.debtIssuanceUsd ?? 0) +
      Math.max(0, q.preferredIssuanceUsd ?? 0),
  );
  const maxTot = Math.max(...totals, 1);
  const barW = Math.min(40, (innerW / valid.length) * 0.58);
  const toH = (v: number) => (v / maxTot) * innerH;

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={PAD.top + innerH}
        y2={PAD.top + innerH}
        stroke="var(--chart-grid)"
      />
      {[0, maxTot * 0.5, maxTot].map((v, i) => (
        <text
          key={i}
          x={PAD.left - 8}
          y={PAD.top + innerH - toH(v) + 3}
          textAnchor="end"
          className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
        >
          {formatUsdCompact(v)}
        </text>
      ))}
      {valid.map((q, i) => {
        const cx = PAD.left + ((i + 0.5) / valid.length) * innerW;
        const eq = Math.max(0, q.equityIssuanceUsd ?? 0);
        const db = Math.max(0, q.debtIssuanceUsd ?? 0);
        const pf = Math.max(0, q.preferredIssuanceUsd ?? 0);

        const hEq = toH(eq);
        const hDb = toH(db);
        const hPf = toH(pf);
        const base = PAD.top + innerH;

        return (
          <g key={q.quarterLabel}>
            {hEq > 0 && (
              <rect
                x={cx - barW / 2}
                y={base - hEq}
                width={barW}
                height={hEq}
                fill="#EA580C"
              />
            )}
            {hDb > 0 && (
              <rect
                x={cx - barW / 2}
                y={base - hEq - hDb}
                width={barW}
                height={hDb}
                fill="var(--chart-ink)"
              />
            )}
            {hPf > 0 && (
              <rect
                x={cx - barW / 2}
                y={base - hEq - hDb - hPf}
                width={barW}
                height={hPf}
                fill="var(--chart-zero)"
              />
            )}
            <text
              x={cx}
              y={CHART_H - 10}
              textAnchor="middle"
              className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
            >
              {q.quarterLabel.replace('20', "'")}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const DatDilutionVsBtcChart: React.FC<{
  companies: DatCompanySummary[];
}> = ({ companies }) => {
  const valid = companies.filter(
    (c) => c.dilutionPct !== null || c.efficiency.btcGrowthPct !== null,
  );
  if (valid.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        발행주식수 및 BTC 보유량 변화 비교 데이터가 부족합니다.
      </div>
    );
  }

  const maxPct = Math.max(
    ...valid.flatMap((c) => [c.dilutionPct ?? 0, c.efficiency.btcGrowthPct ?? 0]),
    20,
  );

  return (
    <div className="space-y-3 pt-1">
      {valid.map((c) => {
        const btcW = Math.min(100, Math.max(0, ((c.efficiency.btcGrowthPct ?? 0) / maxPct) * 100));
        const shW = Math.min(100, Math.max(0, ((c.dilutionPct ?? 0) / maxPct) * 100));
        return (
          <div key={c.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-neutral-50">{c.shortName}</span>
              <span className="font-mono-tabular text-neutral-600 dark:text-neutral-400">
                BTC {formatPct(c.efficiency.btcGrowthPct)} / 주식수 {formatPct(c.dilutionPct)}
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <div className="h-full bg-orange-600" style={{ width: `${btcW}%` }} />
              </div>
              <div className="h-2 w-full rounded-sm bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                <div className="h-full bg-neutral-900 dark:bg-neutral-100" style={{ width: `${shW}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DatStressTestChart: React.FC<{
  scenarios: DatStressScenario[];
}> = ({ scenarios }) => {
  if (scenarios.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-xs text-neutral-500 dark:text-neutral-400">
        부채·보유량 공시 데이터가 부족합니다.
      </div>
    );
  }

  const innerW = CHART_W - PAD.left - PAD.right;
  const innerH = CHART_H - PAD.top - PAD.bottom;
  const maxVal = Math.max(
    ...scenarios.flatMap((s) => [s.btcNavUsd, s.netDebtAndPrefUsd]),
    1,
  );
  const getY = (v: number) => PAD.top + innerH - (v / (maxVal * 1.08)) * innerH;
  const barW = 36;
  const oblY = getY(Math.max(0, scenarios[0].netDebtAndPrefUsd));

  return (
    <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full h-[220px] overflow-visible">
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={PAD.top + innerH}
        y2={PAD.top + innerH}
        stroke="var(--chart-grid)"
      />
      {[0, maxVal * 0.5, maxVal].map((v, i) => (
        <text
          key={i}
          x={PAD.left - 8}
          y={getY(v) + 3}
          textAnchor="end"
          className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
        >
          {formatUsdCompact(v)}
        </text>
      ))}
      <line
        x1={PAD.left}
        x2={CHART_W - PAD.right}
        y1={oblY}
        y2={oblY}
        stroke="var(--chart-ink)"
        strokeWidth={1.5}
        strokeDasharray="4 4"
      />
      <text
        x={CHART_W - PAD.right}
        y={oblY - 4}
        textAnchor="end"
        className="fill-neutral-900 dark:fill-neutral-100 text-[10px] font-mono-tabular font-semibold"
      >
        순부채+우선주 {formatUsdCompact(scenarios[0].netDebtAndPrefUsd)}
      </text>

      {scenarios.map((s, i) => {
        const cx = PAD.left + ((i + 0.5) / scenarios.length) * innerW;
        const y = getY(s.btcNavUsd);
        const h = Math.max(PAD.top + innerH - y, 2);
        const danger = s.btcNavUsd < s.netDebtAndPrefUsd;
        return (
          <g key={s.shockPct}>
            <rect
              x={cx - barW / 2}
              y={y}
              width={barW}
              height={h}
              rx={2}
              fill={danger ? 'var(--chart-axis)' : '#EA580C'}
            />
            <text
              x={cx}
              y={y - 4}
              textAnchor="middle"
              className="fill-neutral-800 dark:fill-neutral-200 text-[10px] font-mono-tabular"
            >
              {s.ltvPct !== null ? `LTV ${s.ltvPct.toFixed(0)}%` : 'N/A'}
            </text>
            <text
              x={cx}
              y={CHART_H - 10}
              textAnchor="middle"
              className="fill-neutral-700 dark:fill-neutral-300 text-[10px] font-mono-tabular"
            >
              {s.shockPct === 0 ? '현재' : `${s.shockPct}%`}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
