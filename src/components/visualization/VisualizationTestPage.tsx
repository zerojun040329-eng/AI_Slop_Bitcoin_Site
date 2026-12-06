import React, { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { LongTermDataset } from '../../types/longTerm';
import {
  buildPowerLawSummary,
  POWER_LAW_COEFF_A,
  POWER_LAW_EXPONENT_B,
} from '../../utils/longTermAnalytics';
import { ThemeToggleButton } from '../layout/ThemeToggleButton';

interface VisualizationTestPageProps {
  dataset: LongTermDataset | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const MODULES = [
  { id: 'power_law', label: 'Power Law 궤적' },
  { id: 'halving_cycle', label: '반감기 4년 주기' },
  { id: 'accumulation', label: '상승전환 적립 구간' },
] as const;

type ModuleId = (typeof MODULES)[number]['id'];

export const VisualizationTestPage: React.FC<VisualizationTestPageProps> = ({
  dataset,
  loading,
  error,
  onRefresh,
}) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('power_law');
  const [powerExponent, setPowerExponent] = useState<number>(POWER_LAW_EXPONENT_B);
  const [selectedCycleIdx, setSelectedCycleIdx] = useState<number>(4);

  const summary = useMemo(
    () => (dataset ? buildPowerLawSummary(dataset.priceHistory) : null),
    [dataset],
  );

  const halvingProgress = useMemo(() => {
    if (!dataset) return null;
    const prevBlock = Math.max(0, dataset.nextHalvingBlock - 210_000);
    const done = Math.max(0, dataset.currentBlockHeight - prevBlock);
    const rem = Math.max(0, dataset.nextHalvingBlock - dataset.currentBlockHeight);
    const pct = Math.min(100, (done / 210_000) * 100);
    const remDays = Math.round((rem * dataset.avgBlockIntervalSec) / 86_400);
    return {
      pct,
      remBlocks: rem,
      remDays,
    };
  }, [dataset]);

  const sampledPoints = useMemo(() => {
    const pts = dataset?.priceHistory ?? [];
    if (pts.length === 0) return [];
    const step = Math.max(1, Math.floor(pts.length / 220));
    return pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
  }, [dataset]);

  if (loading && !dataset) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-24 space-y-3 bg-white dark:bg-neutral-950">
        <RefreshCw className="h-6 w-6 text-orange-600 dark:text-orange-500 animate-spin" />
        <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">시각화 데이터 로드 중</div>
      </div>
    );
  }

  const width = 760;
  const height = 280;
  const pad = { top: 20, right: 20, bottom: 28, left: 60 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const minLogP = Math.log10(0.05);
  const maxLogP = Math.log10(350_000);
  const getX = (i: number, len: number) =>
    pad.left + (i / Math.max(len - 1, 1)) * innerW;
  const getY = (p: number) => {
    const lp = Math.log10(Math.max(p, 0.05));
    const t = (lp - minLogP) / (maxLogP - minLogP);
    return pad.top + innerH - Math.min(1, Math.max(0, t)) * innerH;
  };

  const pricePath = sampledPoints
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${getX(i, sampledPoints.length).toFixed(1)} ${getY(
          pt.close,
        ).toFixed(1)}`,
    )
    .join(' ');

  const customFitPath = sampledPoints
    .map((pt, i) => {
      const days = Math.max(pt.daysSinceGenesis, 1);
      const fit = POWER_LAW_COEFF_A * Math.pow(days, powerExponent);
      return `${i === 0 ? 'M' : 'L'} ${getX(i, sampledPoints.length).toFixed(1)} ${getY(
        fit,
      ).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="flex-1 bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 p-5 space-y-6 max-w-[1280px] mx-auto w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div>
          <h1 className="font-display text-lg font-bold text-neutral-950 dark:text-neutral-50">시각화(테스트)</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Bitcoin Power Law · 4년 반감기 주기 인터랙티브 시각화
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {MODULES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveModule(m.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                activeModule === m.id
                  ? 'bg-neutral-950 dark:bg-neutral-100 text-white dark:text-neutral-950'
                  : 'border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
              }`}
            >
              {m.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onRefresh}
            className="rounded border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-1.5 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
          >
            갱신
          </button>
          <ThemeToggleButton />
        </div>
      </div>

      {error && (
        <div className="rounded border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 text-xs text-neutral-700 dark:text-neutral-300">
          {error}
        </div>
      )}

      <div className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/50 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
            {activeModule === 'power_law' && '로그 가격 궤적 vs Power Law 기울기 실험'}
            {activeModule === 'halving_cycle' && '반감기 기준 4년 주기 진행률'}
            {activeModule === 'accumulation' && '상승전환 적립매수 구간 하이라이트'}
          </div>
          {activeModule === 'power_law' && (
            <label className="flex items-center gap-2 text-xs font-mono-tabular text-neutral-700 dark:text-neutral-300">
              <span>지수 β = {powerExponent.toFixed(2)}</span>
              <input
                type="range"
                min={5.4}
                max={5.95}
                step={0.01}
                value={powerExponent}
                onChange={(e) => setPowerExponent(Number(e.target.value))}
                className="accent-orange-600"
              />
            </label>
          )}
          {activeModule === 'halving_cycle' && (
            <div className="flex items-center gap-1 text-xs">
              {[1, 2, 3, 4].map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setSelectedCycleIdx(cycle)}
                  className={`rounded px-2.5 py-1 font-mono-tabular cursor-pointer transition-colors ${
                    selectedCycleIdx === cycle
                      ? 'bg-orange-600 text-white'
                      : 'border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {cycle}차 반감기
                </button>
              ))}
            </div>
          )}
        </div>

        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[280px] overflow-visible">
          {[1, 100, 10_000, 100_000].map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="var(--chart-grid-subtle)"
                />
                <text
                  x={pad.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-neutral-500 dark:fill-neutral-400 text-[10px] font-mono-tabular"
                >
                  ${tick.toLocaleString()}
                </text>
              </g>
            );
          })}

          {activeModule === 'accumulation' &&
            sampledPoints.map((pt, i) => {
              if (
                !pt.date.startsWith('2023-') &&
                !pt.date.startsWith('2019-') &&
                !pt.date.startsWith('2026-')
              ) {
                return null;
              }
              const x = getX(i, sampledPoints.length);
              return (
                <rect
                  key={pt.date}
                  x={x}
                  y={pad.top}
                  width={Math.max(innerW / sampledPoints.length, 2)}
                  height={innerH}
                  fill="#F97316"
                  fillOpacity={0.14}
                />
              );
            })}

          <path d={pricePath} fill="none" stroke="var(--chart-ink)" strokeWidth={1.6} />
          <path
            d={customFitPath}
            fill="none"
            stroke="#EA580C"
            strokeWidth={2}
            strokeDasharray={activeModule === 'power_law' ? undefined : '4 3'}
          />
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
          <div>
            <div className="text-neutral-500 dark:text-neutral-400">현재 가격</div>
            <div className="font-mono-tabular font-bold text-neutral-950 dark:text-neutral-50">
              ${Math.round(dataset?.currentSpotPrice ?? 0).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-neutral-500 dark:text-neutral-400">Power Law 적정가</div>
            <div className="font-mono-tabular font-bold text-orange-600 dark:text-orange-500">
              ${Math.round(summary?.currentEval.trendPrice ?? 0).toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-neutral-500 dark:text-neutral-400">현재 반감기 진행률</div>
            <div className="font-mono-tabular font-bold text-neutral-950 dark:text-neutral-50">
              {halvingProgress ? `${halvingProgress.pct.toFixed(1)}%` : 'N/A'}
            </div>
          </div>
          <div>
            <div className="text-neutral-500 dark:text-neutral-400">다음 반감기 잔여</div>
            <div className="font-mono-tabular font-bold text-neutral-950 dark:text-neutral-50">
              {halvingProgress
                ? `${halvingProgress.remDays.toLocaleString()}일 · 블록 #${dataset?.nextHalvingBlock.toLocaleString()}`
                : 'N/A'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
