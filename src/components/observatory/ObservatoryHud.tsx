import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Box, Cpu, Eye, EyeOff, Fuel, Globe2, Layers, X } from 'lucide-react';
import type { ObservatoryConnectionStatus } from '../../hooks/useBitcoinObservatory';
import type { ObservatorySelection, ObservatorySnapshot } from '../../types/observatory';
import type { ObservatoryQualityMode } from './ObservatoryCanvas';

interface ObservatoryHudProps {
  snapshot: ObservatorySnapshot | null;
  wsStatus: ObservatoryConnectionStatus;
  blockEventSeq: number;
  selection: ObservatorySelection | null;
  qualityMode: ObservatoryQualityMode;
  onToggleQuality: () => void;
  onClearSelection: () => void;
  onSelectLatestBlock: () => void;
}

function formatRelativeAge(timestampSec: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor(nowMs / 1000 - timestampSec));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `~ ${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  return `~ ${hrs}h ${mins % 60}m ago`;
}

function buildPolylinePath(values: number[], width: number, height: number): { line: string; area: string } {
  if (values.length < 2) {
    return { line: '', area: '' };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1e-6, max - min);
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const norm = (v - min) / span;
    const y = height - 4 - norm * (height - 8);
    return { x, y };
  });

  const line = pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  return { line, area };
}

export const ObservatoryHud: React.FC<ObservatoryHudProps> = ({
  snapshot,
  wsStatus,
  blockEventSeq,
  selection,
  qualityMode,
  onToggleQuality,
  onClearSelection,
  onSelectLatestBlock,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [hudCompactHidden, setHudCompactHidden] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const utcClock = useMemo(() => {
    return new Date(nowMs).toISOString().slice(11, 19) + ' UTC';
  }, [nowMs]);

  const latestBlock = snapshot?.blocks[0] ?? null;
  const mempoolMb =
    snapshot?.mempool.vsizeBytes !== null && snapshot?.mempool.vsizeBytes !== undefined
      ? (snapshot.mempool.vsizeBytes / 1_000_000).toFixed(1)
      : null;

  // Real fee-histogram sparkline (cumulative buckets from mempool.space)
  const mempoolCurve = useMemo(() => {
    const hist = snapshot?.mempool.feeHistogram ?? [];
    if (hist.length >= 3) {
      const vals = hist.slice(0, 14).map((b) => Math.log10(1 + Math.max(0, b[1]))).reverse();
      return buildPolylinePath(vals, 136, 30);
    }
    const mb = snapshot?.mempool.mempoolBlocks ?? [];
    if (mb.length >= 2) {
      const vals = mb.map((b) => b.nTx).reverse();
      return buildPolylinePath(vals, 136, 30);
    }
    return { line: '', area: '' };
  }, [snapshot]);

  // Real projected mempool block median fees sparkline
  const feeCurve = useMemo(() => {
    const mb = snapshot?.mempool.mempoolBlocks ?? [];
    if (mb.length >= 2) {
      const vals = mb.map((b) => b.medianFee).reverse();
      return buildPolylinePath(vals, 136, 30);
    }
    const blocks = snapshot?.blocks ?? [];
    const fees = blocks
      .map((b) => b.medianFee)
      .filter((v): v is number => v !== null)
      .reverse();
    if (fees.length >= 2) {
      return buildPolylinePath(fees, 136, 30);
    }
    return { line: '', area: '' };
  }, [snapshot]);

  // Real block interval series from last blocks
  const blockIntervalBars = useMemo(() => {
    const blocks = snapshot?.blocks ?? [];
    if (blocks.length < 2) return [];
    const intervals: number[] = [];
    for (let i = 0; i < Math.min(9, blocks.length - 1); i++) {
      const dtMin = Math.max(0.5, (blocks[i].timestamp - blocks[i + 1].timestamp) / 60);
      intervals.push(Math.min(35, dtMin));
    }
    return intervals.reverse();
  }, [snapshot]);

  const statusLabel =
    wsStatus === 'live'
      ? 'NETWORK ACTIVE'
      : wsStatus === 'connecting'
        ? 'SYNCING STREAM'
        : wsStatus === 'reconnecting'
          ? 'RECONNECTING'
          : 'POLLING LIVE';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none text-[#F0F2F5]">
      {/* Top-Left Title — positioned cleanly below HomeFloatingMenu (top-4 left-4) */}
      <header className="pointer-events-auto fixed top-14 left-4 sm:left-5 max-w-[260px] sm:max-w-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D6AD58]/70 bg-[#05070B]/80 text-xs font-semibold text-[#D6AD58]">
            ₿
          </div>
          <div>
            <h1 className="font-display text-xs sm:text-sm font-semibold tracking-[0.22em] text-[#F0F2F5]">
              BITCOIN OBSERVATORY
            </h1>
            <p className="font-mono-tabular text-[10px] tracking-[0.26em] text-[#D6AD58]/90">
              THE LIVING NETWORK
            </p>
          </div>
        </div>
        <div className="mt-2 h-px w-full bg-gradient-to-r from-[#D6AD58]/65 via-[#F0F2F5]/20 to-transparent" />
      </header>

      {/* Top-Right Status Bar + Quality Toggle + Mobile HUD Toggle */}
      <div className="pointer-events-auto fixed top-4 right-4 sm:right-5 flex items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 rounded-sm border border-[#F0F2F5]/12 bg-[#05070B]/70 px-2.5 py-1 text-[11px] font-mono-tabular">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              wsStatus === 'live' ? 'bg-[#53D6D2]' : 'bg-[#D6AD58]'
            }`}
          />
          <span className="tracking-[0.14em] text-[#53D6D2]">{statusLabel}</span>
          <span className="hidden sm:inline text-[#F0F2F5]/25">|</span>
          <span className="hidden sm:inline text-[#F0F2F5]/75">{utcClock}</span>
        </div>

        <button
          type="button"
          onClick={onToggleQuality}
          title="렌더링 품질 전환 (HIGH / 30FPS ECO)"
          className="rounded-sm border border-[#F0F2F5]/15 bg-[#05070B]/75 px-2 py-1 text-[10px] font-mono-tabular tracking-[0.12em] text-[#F0F2F5]/75 hover:border-[#D6AD58]/60 hover:text-[#D6AD58] transition-colors cursor-pointer"
        >
          {qualityMode === 'high' ? '60FPS' : '30FPS'}
        </button>

        <button
          type="button"
          onClick={() => setHudCompactHidden((v) => !v)}
          aria-label={hudCompactHidden ? 'HUD 표시' : 'HUD 숨기기'}
          className="sm:hidden rounded-sm border border-[#F0F2F5]/15 bg-[#05070B]/75 p-1.5 text-[#F0F2F5]/75 hover:text-[#F0F2F5] cursor-pointer"
        >
          {hudCompactHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Main Corner Telemetry Panels */}
      {!hudCompactHidden && (
        <>
          {/* Upper-Left: LATEST BLOCK */}
          {latestBlock && (
            <button
              type="button"
              onClick={onSelectLatestBlock}
              className="pointer-events-auto fixed top-32 left-4 sm:left-5 w-48 sm:w-56 text-left rounded-sm border border-[#F0F2F5]/12 bg-[#05070B]/65 px-3.5 py-2.5 hover:border-[#D6AD58]/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[10px] font-mono-tabular tracking-[0.16em] text-[#F0F2F5]/65">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="h-3 w-3 text-[#D6AD58]" />
                  LATEST BLOCK
                </span>
                {blockEventSeq > 0 && (
                  <span className="text-[#53D6D2]">NEW</span>
                )}
              </div>
              <div className="mt-1 font-mono-tabular text-xl sm:text-2xl font-semibold tracking-tight text-[#D6AD58]">
                #{latestBlock.height.toLocaleString()}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono-tabular text-[#F0F2F5]/60">
                <span>{formatRelativeAge(latestBlock.timestamp, nowMs)}</span>
                <span>{latestBlock.txCount.toLocaleString()} txs</span>
              </div>
            </button>
          )}

          {/* Bottom-Left: NETWORK STATUS */}
          {(snapshot?.network.hashrateEh !== null || snapshot?.network.totalNodes !== null) && (
            <div className="hidden md:block pointer-events-auto fixed bottom-20 left-5 w-56 rounded-sm border border-[#F0F2F5]/12 bg-[#05070B]/65 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular tracking-[0.16em] text-[#F0F2F5]/65">
                <Cpu className="h-3 w-3 text-[#D6AD58]" />
                NETWORK STATUS
              </div>

              {snapshot?.network.hashrateEh !== null && snapshot?.network.hashrateEh !== undefined && (
                <div className="mt-2">
                  <div className="font-mono-tabular text-base font-medium text-[#F0F2F5]">
                    ~ {snapshot.network.hashrateEh.toFixed(1)}{' '}
                    <span className="text-xs text-[#D6AD58]">EH/s</span>
                  </div>
                  <div className="text-[10px] font-mono-tabular tracking-[0.12em] text-[#F0F2F5]/45">
                    HASHRATE (EST.)
                  </div>
                </div>
              )}

              {snapshot?.network.totalNodes !== null && snapshot?.network.totalNodes !== undefined && (
                <div className="mt-2.5 border-t border-[#F0F2F5]/10 pt-2">
                  <div className="font-mono-tabular text-base font-medium text-[#F0F2F5]">
                    ~ {snapshot.network.totalNodes.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-mono-tabular tracking-[0.12em] text-[#53D6D2]/80">
                    REACHABLE NODES
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Right: MEMPOOL */}
          {(mempoolMb !== null || snapshot?.mempool.count !== null) && (
            <div className="pointer-events-auto fixed top-16 right-4 sm:right-5 w-48 sm:w-52 rounded-sm border border-[#F0F2F5]/12 bg-[#05070B]/65 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular tracking-[0.16em] text-[#F0F2F5]/65">
                <Layers className="h-3 w-3 text-[#53D6D2]" />
                MEMPOOL
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-xl font-semibold text-[#F0F2F5]">
                  {mempoolMb ?? '—'}
                </span>
                <span className="font-mono-tabular text-xs text-[#D6AD58]">MB</span>
              </div>
              {snapshot?.mempool.count !== null && snapshot?.mempool.count !== undefined && (
                <div className="text-[10px] font-mono-tabular text-[#F0F2F5]/55">
                  {snapshot.mempool.count.toLocaleString()} unconfirmed txs
                </div>
              )}
              {mempoolCurve.line && (
                <svg viewBox="0 0 136 30" className="mt-1.5 h-7 w-full overflow-visible">
                  <path d={mempoolCurve.area} fill="rgba(83, 214, 210, 0.14)" />
                  <path d={mempoolCurve.line} fill="none" stroke="#53D6D2" strokeWidth="1.2" />
                </svg>
              )}
            </div>
          )}

          {/* Mid-Right: FEE MARKET */}
          {snapshot?.fees.fastestFee !== null && snapshot?.fees.fastestFee !== undefined && (
            <div className="hidden sm:block pointer-events-auto fixed top-[12.8rem] right-5 w-52 rounded-sm border border-[#F0F2F5]/12 bg-[#05070B]/65 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular tracking-[0.16em] text-[#F0F2F5]/65">
                <Fuel className="h-3 w-3 text-[#D6AD58]" />
                FEE MARKET
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-xl font-semibold text-[#F0F2F5]">
                  {snapshot.fees.fastestFee}
                </span>
                <span className="font-mono-tabular text-xs text-[#D6AD58]">sat/vB</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2.5 text-[10px] font-mono-tabular text-[#F0F2F5]/55">
                {snapshot.fees.halfHourFee !== null && (
                  <span>30m: {snapshot.fees.halfHourFee}</span>
                )}
                {snapshot.fees.hourFee !== null && <span>1h: {snapshot.fees.hourFee}</span>}
              </div>
              {feeCurve.line && (
                <svg viewBox="0 0 136 30" className="mt-1.5 h-7 w-full overflow-visible">
                  <path d={feeCurve.area} fill="rgba(214, 173, 88, 0.16)" />
                  <path d={feeCurve.line} fill="none" stroke="#D6AD58" strokeWidth="1.2" />
                </svg>
              )}
            </div>
          )}

          {/* Mid-Lower Right Cue Label for 3D Blockchain Flow */}
          <div className="hidden lg:block fixed bottom-[6.2rem] right-5 text-right">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono-tabular tracking-[0.18em] text-[#D6AD58]/80">
              <Box className="h-3 w-3" />
              BLOCKCHAIN FLOW · CLICK CUBE TO INSPECT
            </div>
          </div>

          {/* Bottom-Center Global Telemetry Strip */}
          <div className="pointer-events-auto fixed bottom-3.5 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-2xl">
            <div className="mb-1 text-center font-mono-tabular text-[9px] sm:text-[10px] tracking-[0.28em] text-[#F0F2F5]/55">
              DECENTRALIZED GLOBAL NETWORK
            </div>
            <div className="grid grid-cols-3 divide-x divide-[#F0F2F5]/12 rounded-sm border border-[#F0F2F5]/14 bg-[#05070B]/72 px-3 py-2">
              <div className="px-2 sm:px-3">
                <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-mono-tabular tracking-[0.14em] text-[#F0F2F5]/65">
                  <Globe2 className="h-3 w-3 text-[#53D6D2] shrink-0" />
                  <span className="truncate">GLOBAL NODES</span>
                </div>
                <div className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-medium text-[#F0F2F5]">
                  {snapshot?.network.nodesAvailable
                    ? `${snapshot.nodes.length.toLocaleString()} GEO`
                    : 'UNAVAILABLE'}
                </div>
              </div>

              <div className="px-2 sm:px-3">
                <div className="flex items-center justify-between gap-1 text-[9px] sm:text-[10px] font-mono-tabular tracking-[0.14em] text-[#F0F2F5]/65">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Activity className="h-3 w-3 text-[#D6AD58] shrink-0" />
                    BLOCK TIME
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs sm:text-sm font-medium text-[#F0F2F5]">
                    {snapshot?.network.avgBlockIntervalSec
                      ? `~ ${(snapshot.network.avgBlockIntervalSec / 60).toFixed(1)} min`
                      : '—'}
                  </span>
                  {blockIntervalBars.length > 2 && (
                    <div className="hidden sm:flex items-end gap-0.5 h-3.5">
                      {blockIntervalBars.map((mins, idx) => (
                        <span
                          key={idx}
                          className="w-1 bg-[#F0F2F5]/45"
                          style={{ height: `${Math.max(20, Math.min(100, (mins / 22) * 100))}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-2 sm:px-3">
                <div className="text-[9px] sm:text-[10px] font-mono-tabular tracking-[0.14em] text-[#F0F2F5]/65 truncate">
                  MEMPOOL INFLOW
                </div>
                <div className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-medium text-[#53D6D2]">
                  {snapshot?.mempool.vBytesPerSecond !== null &&
                  snapshot?.mempool.vBytesPerSecond !== undefined
                    ? `${Math.round(snapshot.mempool.vBytesPerSecond).toLocaleString()} vB/s`
                    : snapshot?.mempool.recentTxs.length
                      ? `${snapshot.mempool.recentTxs.length} live txs`
                      : '—'}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Lightweight Inspection Popover when clicking a 3D Block Cube or Globe Node */}
      {selection && (
        <div
          role="dialog"
          aria-label="선택된 네트워크 요소 정보"
          className="pointer-events-auto fixed bottom-24 left-1/2 -translate-x-1/2 sm:left-auto sm:right-5 sm:translate-x-0 w-[calc(100%-2rem)] max-w-xs rounded-sm border border-[#D6AD58]/50 bg-[#05070B]/90 px-4 py-3 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono-tabular text-[10px] tracking-[0.18em] text-[#D6AD58]">
                {selection.kind === 'block' ? 'BLOCKCHAIN FLOW · REAL BLOCK' : 'BITNODES · REAL GEO COORDINATE'}
              </div>
              <div className="mt-0.5 font-mono-tabular text-base font-semibold text-[#F0F2F5]">
                {selection.kind === 'block'
                  ? `Block #${selection.block.height.toLocaleString()}`
                  : `${selection.node.lat.toFixed(2)}°, ${selection.node.lon.toFixed(2)}°`}
              </div>
            </div>
            <button
              type="button"
              onClick={onClearSelection}
              aria-label="상세 정보 닫기"
              className="rounded p-1 text-[#F0F2F5]/60 hover:text-[#F0F2F5] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selection.kind === 'block' ? (
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#F0F2F5]/10 pt-2 text-[11px] font-mono-tabular">
              <div>
                <dt className="text-[#F0F2F5]/50">AGE</dt>
                <dd className="text-[#F0F2F5]">
                  {formatRelativeAge(selection.block.timestamp, nowMs)}
                </dd>
              </div>
              <div>
                <dt className="text-[#F0F2F5]/50">TRANSACTIONS</dt>
                <dd className="text-[#53D6D2]">{selection.block.txCount.toLocaleString()}</dd>
              </div>
              <div>
                <dt className="text-[#F0F2F5]/50">SIZE</dt>
                <dd className="text-[#F0F2F5]">
                  {(selection.block.sizeBytes / 1_000_000).toFixed(2)} MB
                </dd>
              </div>
              <div>
                <dt className="text-[#F0F2F5]/50">MINER POOL</dt>
                <dd className="text-[#D6AD58] truncate">
                  {selection.block.poolName ?? 'Unknown'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#F0F2F5]/50">HASH</dt>
                <dd className="text-[#F0F2F5]/80 truncate">
                  {selection.block.id.slice(0, 14)}…{selection.block.id.slice(-10)}
                </dd>
              </div>
            </dl>
          ) : (
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-[#F0F2F5]/10 pt-2 text-[11px] font-mono-tabular">
              <div>
                <dt className="text-[#F0F2F5]/50">CLUSTER SAMPLE</dt>
                <dd className="text-[#53D6D2]">{selection.nearbyCount} nearby beacons</dd>
              </div>
              <div>
                <dt className="text-[#F0F2F5]/50">SOURCE</dt>
                <dd className="text-[#F0F2F5]">Bitnodes.io</dd>
              </div>
              <div className="col-span-2 text-[10px] text-[#F0F2F5]/55">
                실제 Bitnodes 스냅샷 좌표 기반 위치입니다. 지구본 연결 아크는 시각적 네트워크 표현입니다.
              </div>
            </dl>
          )}
        </div>
      )}
    </div>
  );
};
