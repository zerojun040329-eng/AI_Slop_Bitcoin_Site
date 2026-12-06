import React, { useId, useMemo, useState } from 'react';
import type { CustomStageProps } from '../../registry/customStageRegistry';
import { getGlowFilterId, getGridPatternId, SvgDefs } from '../../primitives/SvgDefs';
import { VIS_COLORS, VIS_SURFACES } from '../../tokens/designTokens';
import { GuideStageShell } from './GuideStageShell';

const ADVANTAGES: readonly string[] = [
  '정확한 저점·고점 예측에 의존하지 않는다.',
  '매수 규칙(+24~+36개월 균등 분할)이 명확하다.',
  '매수 시점과 투자금이 사전에 정의된다.',
  '장기 보유를 기본으로 하여 잦은 매매를 줄인다.',
  '풋옵션을 통해 급격한 하락 위험에 대응할 수 있다.',
];

const LIMITATIONS: readonly string[] = [
  '반감기 사이클이 미래에도 동일하게 반복된다는 보장은 없다.',
  'Power Law 추세가 앞으로도 유지된다는 보장은 없다.',
  '적립매수 구간이 실제 시장 저점과 일치하지 않을 수 있다.',
  '장기 횡보 또는 구조적인 하락장이 발생할 수 있다.',
  '풋옵션은 지속적인 프리미엄 비용이 발생한다.',
  '옵션 만기·행사가격·변동성 가정에 따라 방어 효과가 크게 달라진다.',
];

export const Step08ConclusionStage: React.FC<CustomStageProps> = (stageProps) => {
  const reactId = useId();
  const scopeId = `s8-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [focusMode, setFocusMode] = useState<'both' | 'predict' | 'rule'>('both');

  return (
    <GuideStageShell
      stageProps={stageProps}
      headerRight={
        <div className="inline-flex rounded-md border border-slate-800 bg-[#090D16] p-0.5">
          {[
            { id: 'both', label: '전체 대비' },
            { id: 'predict', label: '경로 예측 한계' },
            { id: 'rule', label: '규칙 기반 대응' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFocusMode(tab.id as 'both' | 'predict' | 'rule')}
              className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                focusMode === tab.id
                  ? 'bg-slate-800 text-[#D6AD55]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      }
    >
      {(bundle) => (
        <Step08Content bundle={bundle} scopeId={scopeId} focusMode={focusMode} />
      )}
    </GuideStageShell>
  );
};

interface Step08ContentProps {
  bundle: import('./useBtcGuideData').BtcGuideDataBundle;
  scopeId: string;
  focusMode: 'both' | 'predict' | 'rule';
}

const Step08Content: React.FC<Step08ContentProps> = ({
  bundle,
  scopeId,
  focusMode,
}) => {
  const recentHistory = useMemo(() => {
    const hist = bundle.dataset.priceHistory.filter((pt) => pt.close > 0);
    return hist.slice(Math.max(0, hist.length - 540));
  }, [bundle.dataset.priceHistory]);

  const plotLeft = 56;
  const splitX = 430;
  const plotRight = 708;
  const plotTop = 32;
  const plotBottom = 266;
  const plotH = plotBottom - plotTop;

  const prices = recentHistory.map((r) => r.close);
  const minP = prices.length > 0 ? Math.min(...prices) * 0.65 : 15_000;
  const maxP = prices.length > 0 ? Math.max(...prices) * 1.45 : 160_000;
  const logMin = Math.log10(Math.max(10, minP));
  const logMax = Math.log10(Math.max(minP * 1.5, maxP));

  const priceToY = (p: number) =>
    plotBottom -
    ((Math.log10(Math.max(10, p)) - logMin) / Math.max(1e-6, logMax - logMin)) * plotH;

  const histPolyline = useMemo(
    () =>
      recentHistory
        .map((pt, i) => {
          const x = plotLeft + (i / Math.max(1, recentHistory.length - 1)) * (splitX - plotLeft);
          return `${x.toFixed(1)},${priceToY(pt.close).toFixed(1)}`;
        })
        .join(' '),
    [recentHistory, logMin, logMax],
  );

  const lastPrice = recentHistory[recentHistory.length - 1]?.close ?? 60_000;
  const lastY = priceToY(lastPrice);

  const futurePaths = [
    {
      id: 'path-up',
      label: '가상 경로 A (강세 확장)',
      color: VIS_COLORS.green.hex,
      d: `M ${splitX} ${lastY.toFixed(1)} C 510 ${(lastY - 24).toFixed(1)}, 600 ${(lastY - 62).toFixed(1)}, ${plotRight} ${(lastY - 82).toFixed(1)}`,
    },
    {
      id: 'path-flat',
      label: '가상 경로 B (장기 횡보)',
      color: VIS_COLORS.blue.hex,
      d: `M ${splitX} ${lastY.toFixed(1)} C 510 ${(lastY - 8).toFixed(1)}, 600 ${(lastY + 12).toFixed(1)}, ${plotRight} ${(lastY + 4).toFixed(1)}`,
    },
    {
      id: 'path-down',
      label: '가상 경로 C (구조적 하락)',
      color: VIS_COLORS.red.hex,
      d: `M ${splitX} ${lastY.toFixed(1)} C 510 ${(lastY + 26).toFixed(1)}, 600 ${(lastY + 72).toFixed(1)}, ${plotRight} ${(lastY + 94).toFixed(1)}`,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Divergence & Rule Execution Visual */}
      <div className="rounded-lg border border-slate-800/90 bg-[#0B111E] overflow-hidden">
        <div className="aspect-[760/296] w-full max-h-[330px]">
          <svg
            viewBox="0 0 760 296"
            className="w-full h-full block select-none"
            role="img"
            aria-label="미래 불확실성과 규칙 기반 대응 비교 시각화"
          >
            <SvgDefs scopeId={scopeId} />
            <rect x={0} y={0} width={760} height={296} fill={VIS_SURFACES.stage} />
            <rect
              x={plotLeft}
              y={plotTop}
              width={plotRight - plotLeft}
              height={plotH}
              fill={`url(#${getGridPatternId(scopeId)})`}
            />

            {/* Rule Execution Corridor (Gold band regardless of path) */}
            {focusMode !== 'predict' && (
              <g>
                <rect
                  x={splitX + 24}
                  y={plotTop + 18}
                  width={plotRight - splitX - 40}
                  height={plotH - 36}
                  rx={6}
                  fill={VIS_COLORS.gold.hex}
                  fillOpacity={focusMode === 'rule' ? 0.14 : 0.08}
                  stroke={VIS_COLORS.gold.hex}
                  strokeOpacity={0.7}
                  strokeWidth={1.5}
                  filter={`url(#${getGlowFilterId(scopeId)})`}
                />
                <text
                  x={(splitX + 24 + plotRight - 16) / 2}
                  y={plotTop + 36}
                  textAnchor="middle"
                  fill={VIS_COLORS.gold.hex}
                  fontSize="11"
                  fontWeight={600}
                >
                  사전 정의된 규칙 실행 (분할 적립 + 풋옵션 방어)
                </text>
              </g>
            )}

            {/* Real Recent Historical BTC Path */}
            <polyline
              points={histPolyline}
              fill="none"
              stroke={VIS_COLORS.white.hex}
              strokeWidth={1.75}
            />

            {/* Today Divider */}
            <line
              x1={splitX}
              y1={plotTop}
              x2={splitX}
              y2={plotBottom}
              stroke={VIS_COLORS.white.hex}
              strokeOpacity={0.5}
              strokeDasharray="4 4"
            />
            <text
              x={splitX}
              y={plotTop - 10}
              textAnchor="middle"
              fill={VIS_COLORS.white.hex}
              fontSize="10.5"
              className="font-mono-tabular"
            >
              현재 시점 (실제 데이터 경계)
            </text>

            {/* Diverging Possible Future Paths (non-historical illustration) */}
            {focusMode !== 'rule' &&
              futurePaths.map((fp) => (
                <g key={fp.id}>
                  <path
                    d={fp.d}
                    fill="none"
                    stroke={fp.color}
                    strokeWidth={1.6}
                    strokeDasharray="5 4"
                    strokeOpacity={0.85}
                  />
                </g>
              ))}

            <circle
              cx={splitX}
              cy={lastY}
              r={4.5}
              fill={VIS_COLORS.gold.hex}
              filter={`url(#${getGlowFilterId(scopeId)})`}
            />

            <rect
              x={plotLeft}
              y={plotTop}
              width={plotRight - plotLeft}
              height={plotH}
              fill="none"
              stroke={VIS_COLORS.gray.hex}
              strokeOpacity={0.35}
            />

            <text
              x={splitX + 12}
              y={plotBottom + 18}
              fill={VIS_COLORS.gray.hex}
              fontSize="10"
            >
              점선 영역은 예측 불가능한 다중 시나리오(가상 경로) 표현이며 실제 과거 데이터가 아닙니다
            </text>
          </svg>
        </div>
      </div>

      {/* Pros & Limitations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-4 space-y-2">
          <h3 className="text-xs font-semibold text-[#52C49A]">전략의 장점</h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {ADVANTAGES.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#52C49A] shrink-0">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-slate-800/80 bg-[#0A0F1A] p-4 space-y-2">
          <h3 className="text-xs font-semibold text-[#E77B7B]">한계 및 위험</h3>
          <ul className="space-y-1.5 text-xs text-slate-300">
            {LIMITATIONS.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="text-[#E77B7B] shrink-0">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Closing Core Statement */}
      <div className="rounded-lg border border-[#D6AD55]/50 bg-[#12100B] px-5 py-4 text-center">
        <p className="text-sm sm:text-base font-semibold text-[#F3D283] tracking-tight">
          시장을 정확하게 예측하는 대신, 다양한 시장 상황에 대응할 수 있는 단순하고 명확한 규칙을 만든다.
        </p>
      </div>
    </div>
  );
};
