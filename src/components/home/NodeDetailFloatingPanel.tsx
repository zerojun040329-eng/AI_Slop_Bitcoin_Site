import React from 'react';
import { X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTheme } from '../../context/ThemeContext';
import { getValueColor } from './homeTokens';
import type {
  HomeMarketNetworkViewModel,
  NetworkNodeId,
} from './marketNetworkAdapter';

export interface NodeDetailFloatingPanelProps {
  nodeId: NetworkNodeId;
  model: HomeMarketNetworkViewModel;
  corrWindow: '24h' | '30d';
  onClose: () => void;
}

const ASSET_DESCRIPTIONS: Record<string, string> = {
  BTC: '글로벌 유동성·위험선호 중심 노드 (기존 4년 5분봉 및 일봉 시계열)',
  SPY: '미국 대형주 S&P 500 지수 추종 ETF 무기한 선물',
  QQQ: '미국 기술주 Nasdaq-100 지수 추종 ETF 무기한 선물',
  XAU: '금(Gold) 현물 가격 기반 원자재 무기한 선물',
  WTI: '서부텍사스산원유(WTI) 원자재 무기한 선물',
  TLT: '미국 20년 이상 장기 국채 ETF 무기한 선물',
};

function getAnchorPositionClass(nodeId: NetworkNodeId): string {
  switch (nodeId) {
    case 'BTC':
      return 'md:left-[63%] md:top-4 md:right-auto md:bottom-auto md:translate-x-0';
    case 'SPY':
      return 'md:left-3 md:top-[16%] md:right-auto md:bottom-auto md:translate-x-0';
    case 'QQQ':
      return 'md:right-[14%] md:top-3 md:left-auto md:bottom-auto md:translate-x-0';
    case 'XAU':
      return 'md:left-3 md:bottom-[14%] md:right-auto md:top-auto md:translate-x-0';
    case 'WTI':
      return 'md:left-[18%] md:bottom-3 md:right-auto md:top-auto md:translate-x-0';
    case 'TLT':
      return 'md:right-3 md:bottom-[14%] md:left-auto md:top-auto md:translate-x-0';
    case 'M2':
      return 'md:right-3 md:top-[16%] md:left-auto md:bottom-auto md:translate-x-0';
    case 'DGS10':
      return 'md:right-3 md:bottom-[14%] md:left-auto md:top-auto md:translate-x-0';
  }
}

function formatPrice(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

function formatCorr(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'N/A';
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(3)}`;
}

function formatUtcShort(iso: string | null): string {
  if (!iso) return 'N/A';
  return `${iso.replace('T', ' ').slice(0, 16)} UTC`;
}

function interpretCorrelation(r: number | null): string {
  if (r === null || !Number.isFinite(r)) return '상관계수 미산출 (표본 부족)';
  const abs = Math.abs(r);
  const strength =
    abs >= 0.7 ? '강한' : abs >= 0.4 ? '뚜렷한' : abs >= 0.2 ? '완만한' : '미약한';
  const dir = r >= 0 ? '양(+)의 동조화' : '음(-)의 역행';
  return `${strength} ${dir} 경향`;
}

function directionalTextColor(
  val: number | null | undefined,
  isDark = false,
): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return isDark ? '#A3A3A3' : '#737373';
  }
  return getValueColor(val, isDark);
}

export const NodeDetailFloatingPanel: React.FC<NodeDetailFloatingPanelProps> = ({
  nodeId,
  model,
  corrWindow,
  onClose,
}) => {
  const { isDark } = useTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const positionClass = getAnchorPositionClass(nodeId);

  const isMacro = nodeId === 'M2' || nodeId === 'DGS10';
  const assetNode =
    nodeId === 'BTC'
      ? model.centerBtc
      : model.surroundingAssets.find((a) => a.id === nodeId) ?? null;
  const assetEdge =
    !isMacro && nodeId !== 'BTC'
      ? model.assetEdges.find((e) => e.targetId === nodeId) ?? null
      : null;

  return (
    <motion.aside
      key={nodeId}
      role="dialog"
      aria-label={`${nodeId} 상세 정보`}
      onClick={(e) => e.stopPropagation()}
      initial={
        prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 6 }
      }
      animate={
        prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
      }
      exit={
        prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }
      }
      transition={{
        duration: prefersReducedMotion ? 0 : 0.18,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={`absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(92vw,292px)] ${positionClass} z-20 rounded-md border border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md p-3.5 shadow-lg text-xs text-neutral-950 dark:text-neutral-50`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-neutral-200 dark:border-neutral-800">
        <div className="min-w-0">
          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium truncate">
            {isMacro
              ? `거시경제 · ${nodeId === 'M2' ? model.m2Node.seriesCode : model.dgs10Node.seriesCode}`
              : assetNode?.id === 'BTC'
                ? '중심 자산 · BTCUSDT'
                : `자산시장 · ${assetNode?.symbol ?? nodeId}`}
          </div>
          <div className="text-sm font-semibold text-neutral-950 dark:text-neutral-50 mt-0.5 truncate">
            {nodeId === 'M2'
              ? model.m2Node.label
              : nodeId === 'DGS10'
                ? model.dgs10Node.label
                : assetNode?.id ?? nodeId}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="상세 패널 닫기"
          className="h-6 w-6 rounded flex items-center justify-center text-neutral-500 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-neutral-50 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0 cursor-pointer focus:outline-none"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body */}
      {isMacro ? (
        nodeId === 'M2' ? (
          <div className="pt-2.5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">전년 동월 대비(YoY)</span>
              <span
                className="font-mono-tabular text-base font-semibold"
                style={{ color: directionalTextColor(model.m2Node.changeValue, isDark) }}
              >
                {model.m2Node.primaryValueText}
              </span>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 font-mono-tabular text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">최신 M2 잔액</span>
                <span className="text-neutral-900 dark:text-neutral-100">
                  {model.m2Node.rawLatestValue !== null
                    ? `${model.m2Node.rawLatestValue.toLocaleString('en-US', {
                        maximumFractionDigits: 1,
                      })} B`
                    : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">BTC ↔ M2 교차 r</span>
                <span style={{ color: directionalTextColor(model.btcM2CrossEdge.correlation, isDark) }}>
                  {formatCorr(model.btcM2CrossEdge.correlation)} (n=
                  {model.btcM2CrossEdge.sampleCount})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">기준일 · 관측수</span>
                <span className="text-neutral-700 dark:text-neutral-300">
                  {model.m2Node.latestDate ?? 'N/A'} · {model.m2Node.pointCount}개
                </span>
              </div>
            </div>

            <div className="text-[10px] text-orange-600 dark:text-orange-500 pt-1 border-t border-neutral-100 dark:border-neutral-800">
              재클릭 시 상세 네트워크로 전환
            </div>
          </div>
        ) : (
          <div className="pt-2.5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-neutral-500 dark:text-neutral-400">10년물 국채금리</span>
              <span className="font-mono-tabular text-base font-semibold text-neutral-950 dark:text-neutral-50">
                {model.dgs10Node.primaryValueText}
              </span>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 font-mono-tabular text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">최근 변화량</span>
                <span style={{ color: directionalTextColor(model.dgs10Node.changeValue, isDark) }}>
                  {model.dgs10Node.secondaryValueText}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">M2 ↔ DGS10 r</span>
                <span style={{ color: directionalTextColor(model.macroPairEdge.correlation, isDark) }}>
                  {formatCorr(model.macroPairEdge.correlation)} (n=
                  {model.macroPairEdge.sampleCount})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">기준일 · 관측수</span>
                <span className="text-neutral-700 dark:text-neutral-300">
                  {model.dgs10Node.latestDate ?? 'N/A'} · {model.dgs10Node.pointCount}개
                </span>
              </div>
            </div>
          </div>
        )
      ) : assetNode ? (
        <div className="pt-2.5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-base font-semibold text-neutral-950 dark:text-neutral-50">
              {assetNode.status === 'syncing' ? '로딩 중' : formatPrice(assetNode.latestPrice)}
            </span>
            <span
              className="font-mono-tabular text-xs font-semibold"
              style={{ color: directionalTextColor(assetNode.change24hPct, isDark) }}
            >
              24h {formatPct(assetNode.change24hPct)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 font-mono-tabular text-[11px]">
            <div>
              <div className="text-neutral-500 dark:text-neutral-400 font-sans">1시간</div>
              <div style={{ color: directionalTextColor(assetNode.change1hPct, isDark) }}>
                {formatPct(assetNode.change1hPct)}
              </div>
            </div>
            <div>
              <div className="text-neutral-500 dark:text-neutral-400 font-sans">4시간</div>
              <div style={{ color: directionalTextColor(assetNode.change4hPct, isDark) }}>
                {formatPct(assetNode.change4hPct)}
              </div>
            </div>
            <div>
              <div className="text-neutral-500 dark:text-neutral-400 font-sans">24시간</div>
              <div style={{ color: directionalTextColor(assetNode.change24hPct, isDark) }}>
                {formatPct(assetNode.change24hPct)}
              </div>
            </div>
          </div>

          {assetEdge ? (
            <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 font-mono-tabular text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">
                  BTC 상관 ({corrWindow === '24h' ? '24시간' : '30일'})
                </span>
                <span
                  className="font-semibold"
                  style={{ color: directionalTextColor(assetEdge.correlation, isDark) }}
                >
                  {formatCorr(assetEdge.correlation)} (n={assetEdge.sampleCount})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">
                  {corrWindow === '24h' ? '참고 (30일)' : '참고 (24시간)'}
                </span>
                <span className="text-neutral-700 dark:text-neutral-300">
                  {corrWindow === '24h'
                    ? `${formatCorr(assetEdge.correlation30d)} (n=${assetEdge.sampleCount30d})`
                    : `${formatCorr(assetEdge.correlation24h)} (n=${assetEdge.sampleCount24h})`}
                </span>
              </div>
              <div className="text-neutral-600 dark:text-neutral-400 font-sans">
                {interpretCorrelation(assetEdge.correlation)}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 pt-2 border-t border-neutral-100 dark:border-neutral-800 font-mono-tabular text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">BTC ↔ M2 교차 r</span>
                <span style={{ color: directionalTextColor(model.btcM2CrossEdge.correlation, isDark) }}>
                  {formatCorr(model.btcM2CrossEdge.correlation)} (n=
                  {model.btcM2CrossEdge.sampleCount})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500 dark:text-neutral-400 font-sans">저장 5분봉</span>
                <span className="text-neutral-700 dark:text-neutral-300">
                  {assetNode.storedBars.toLocaleString('en-US')}봉
                </span>
              </div>
            </div>
          )}

          <div className="pt-1.5 border-t border-neutral-100 dark:border-neutral-800 space-y-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            <p className="leading-relaxed">{ASSET_DESCRIPTIONS[assetNode.id] ?? ''}</p>
            {assetNode.id !== 'BTC' && (
              <div className="text-[10px] text-orange-600 dark:text-orange-500">
                재클릭 시 상세 탐색 화면으로 전환
              </div>
            )}
            <div className="flex justify-between gap-2 font-mono-tabular text-[10px] text-neutral-400 dark:text-neutral-500">
              <span>{assetNode.providerLabel}</span>
              <span>{formatUtcShort(assetNode.latestTimestampIso)}</span>
            </div>
          </div>
        </div>
      ) : null}
    </motion.aside>
  );
};
