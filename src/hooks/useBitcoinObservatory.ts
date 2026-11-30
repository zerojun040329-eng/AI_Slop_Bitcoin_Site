import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ObservatoryBlock,
  ObservatoryMempoolBlock,
  ObservatorySnapshot,
} from '../types/observatory';

export type ObservatoryConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'polling';

interface MempoolWsBlock {
  id: string;
  height: number;
  timestamp: number;
  tx_count: number;
  size: number;
  weight: number;
  extras?: {
    medianFee?: number;
    totalFees?: number;
    avgFeeRate?: number;
    pool?: { name?: string };
  };
}

interface MempoolWsPayload {
  blocks?: MempoolWsBlock[];
  block?: MempoolWsBlock;
  mempoolInfo?: {
    size?: number;
    bytes?: number;
    usage?: number;
    total_fee?: number;
  };
  vBytesPerSecond?: number;
  fees?: {
    fastestFee?: number;
    halfHourFee?: number;
    hourFee?: number;
    economyFee?: number;
    minimumFee?: number;
  };
  'mempool-blocks'?: Array<{
    blockVSize?: number;
    nTx?: number;
    medianFee?: number;
    totalFees?: number;
  }>;
}

function mapWsBlock(raw: MempoolWsBlock): ObservatoryBlock {
  return {
    height: raw.height,
    id: raw.id,
    timestamp: raw.timestamp,
    txCount: raw.tx_count,
    sizeBytes: raw.size,
    weight: raw.weight,
    poolName: raw.extras?.pool?.name ?? null,
    medianFee: typeof raw.extras?.medianFee === 'number' ? raw.extras.medianFee : null,
    totalFeesSat: typeof raw.extras?.totalFees === 'number' ? raw.extras.totalFees : null,
    avgFeeRate: typeof raw.extras?.avgFeeRate === 'number' ? raw.extras.avgFeeRate : null,
  };
}

function computeAvgBlockInterval(blocks: ObservatoryBlock[]): number | null {
  if (blocks.length < 2) return null;
  const diffs: number[] = [];
  for (let i = 0; i < blocks.length - 1; i++) {
    const dt = blocks[i].timestamp - blocks[i + 1].timestamp;
    if (dt > 0 && dt < 7200) diffs.push(dt);
  }
  if (diffs.length === 0) return null;
  return diffs.reduce((acc, val) => acc + val, 0) / diffs.length;
}

export interface UseBitcoinObservatoryResult {
  snapshot: ObservatorySnapshot | null;
  loading: boolean;
  error: string | null;
  wsStatus: ObservatoryConnectionStatus;
  blockEventSeq: number;
  latestEventBlock: ObservatoryBlock | null;
  refresh: () => void;
}

export function useBitcoinObservatory(active: boolean): UseBitcoinObservatoryResult {
  const [snapshot, setSnapshot] = useState<ObservatorySnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<ObservatoryConnectionStatus>('connecting');
  const [blockEventSeq, setBlockEventSeq] = useState<number>(0);
  const [latestEventBlock, setLatestEventBlock] = useState<ObservatoryBlock | null>(null);

  const highestSeenHeightRef = useRef<number | null>(null);
  const mountedRef = useRef<boolean>(true);

  const registerLatestBlock = useCallback((candidate: ObservatoryBlock | undefined) => {
    if (!candidate || !Number.isFinite(candidate.height)) return;
    const prev = highestSeenHeightRef.current;
    if (prev === null) {
      highestSeenHeightRef.current = candidate.height;
      return;
    }
    if (candidate.height > prev) {
      highestSeenHeightRef.current = candidate.height;
      setLatestEventBlock(candidate);
      setBlockEventSeq((seq) => seq + 1);
    }
  }, []);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/observatory/snapshot');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ObservatorySnapshot;
      if (!mountedRef.current) return;

      if (data.blocks.length > 0) {
        registerLatestBlock(data.blocks[0]);
      }

      setSnapshot((prev) => {
        if (!prev) return data;
        // Preserve higher-frequency WS blocks/vBytesPerSecond if fresher than REST snapshot
        const mergedBlocks =
          prev.blocks.length > 0 &&
          data.blocks.length > 0 &&
          prev.blocks[0].height > data.blocks[0].height
            ? prev.blocks
            : data.blocks;

        return {
          ...data,
          blocks: mergedBlocks,
          mempool: {
            ...data.mempool,
            vBytesPerSecond: prev.mempool.vBytesPerSecond ?? data.mempool.vBytesPerSecond,
          },
          network: {
            ...data.network,
            avgBlockIntervalSec:
              computeAvgBlockInterval(mergedBlocks) ?? data.network.avgBlockIntervalSec,
          },
        };
      });
      setError(null);
      setLoading(false);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Network unavailable');
      setLoading(false);
    }
  }, [registerLatestBlock]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!active) return;

    void fetchSnapshot();
    const restTimer = window.setInterval(() => {
      void fetchSnapshot();
    }, 45_000);

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let cancelled = false;
    let attempt = 0;

    const connectWs = () => {
      if (cancelled) return;
      setWsStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        ws = new WebSocket('wss://mempool.space/api/v1/ws');
      } catch {
        setWsStatus('polling');
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        if (!mountedRef.current || cancelled) return;
        setWsStatus('live');
        ws?.send(
          JSON.stringify({
            action: 'want',
            data: ['blocks', 'stats', 'mempool-blocks'],
          }),
        );
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current || cancelled) return;
        let payload: MempoolWsPayload;
        try {
          payload = JSON.parse(String(event.data)) as MempoolWsPayload;
        } catch {
          return;
        }

        if (payload.block) {
          const newBlock = mapWsBlock(payload.block);
          registerLatestBlock(newBlock);
        } else if (Array.isArray(payload.blocks) && payload.blocks.length > 0) {
          registerLatestBlock(mapWsBlock(payload.blocks[0]));
        }

        setSnapshot((prev) => {
          const base: ObservatorySnapshot = prev ?? {
            blocks: [],
            mempool: {
              count: null,
              vsizeBytes: null,
              totalFeeBtc: null,
              vBytesPerSecond: null,
              feeHistogram: [],
              mempoolBlocks: [],
              recentTxs: [],
            },
            fees: {
              fastestFee: null,
              halfHourFee: null,
              hourFee: null,
              economyFee: null,
              minimumFee: null,
            },
            network: {
              hashrateEh: null,
              difficultyT: null,
              avgBlockIntervalSec: null,
              totalNodes: null,
              reachableNodes: null,
              bitnodesTimestamp: null,
              nodesAvailable: false,
            },
            nodes: [],
            fetchedAt: new Date().toISOString(),
            sources: {
              blocks: 'mempool.space',
              mempool: 'mempool.space',
              nodes: 'unavailable',
            },
          };

          let nextBlocks = base.blocks;
          if (Array.isArray(payload.blocks) && payload.blocks.length > 0) {
            nextBlocks = payload.blocks.slice(0, 10).map(mapWsBlock);
          } else if (payload.block) {
            const incoming = mapWsBlock(payload.block);
            const deduped = base.blocks.filter((b) => b.height !== incoming.height);
            nextBlocks = [incoming, ...deduped].slice(0, 10);
          }

          const nextMempoolBlocks: ObservatoryMempoolBlock[] = Array.isArray(
            payload['mempool-blocks'],
          )
            ? payload['mempool-blocks'].slice(0, 6).map((mb) => ({
                blockVSize: mb.blockVSize ?? 0,
                nTx: mb.nTx ?? 0,
                medianFee: mb.medianFee ?? 0,
                totalFees: mb.totalFees ?? 0,
              }))
            : base.mempool.mempoolBlocks;

          const nextCount =
            typeof payload.mempoolInfo?.size === 'number'
              ? payload.mempoolInfo.size
              : base.mempool.count;
          const nextVsize =
            typeof payload.mempoolInfo?.bytes === 'number'
              ? payload.mempoolInfo.bytes
              : base.mempool.vsizeBytes;
          const nextTotalFee =
            typeof payload.mempoolInfo?.total_fee === 'number'
              ? payload.mempoolInfo.total_fee
              : base.mempool.totalFeeBtc;

          return {
            ...base,
            blocks: nextBlocks,
            mempool: {
              ...base.mempool,
              count: nextCount,
              vsizeBytes: nextVsize,
              totalFeeBtc: nextTotalFee,
              vBytesPerSecond:
                typeof payload.vBytesPerSecond === 'number'
                  ? payload.vBytesPerSecond
                  : base.mempool.vBytesPerSecond,
              mempoolBlocks: nextMempoolBlocks,
            },
            fees: payload.fees
              ? {
                  fastestFee:
                    typeof payload.fees.fastestFee === 'number'
                      ? payload.fees.fastestFee
                      : base.fees.fastestFee,
                  halfHourFee:
                    typeof payload.fees.halfHourFee === 'number'
                      ? payload.fees.halfHourFee
                      : base.fees.halfHourFee,
                  hourFee:
                    typeof payload.fees.hourFee === 'number'
                      ? payload.fees.hourFee
                      : base.fees.hourFee,
                  economyFee:
                    typeof payload.fees.economyFee === 'number'
                      ? payload.fees.economyFee
                      : base.fees.economyFee,
                  minimumFee:
                    typeof payload.fees.minimumFee === 'number'
                      ? payload.fees.minimumFee
                      : base.fees.minimumFee,
                }
              : base.fees,
            network: {
              ...base.network,
              avgBlockIntervalSec:
                computeAvgBlockInterval(nextBlocks) ?? base.network.avgBlockIntervalSec,
            },
            fetchedAt: new Date().toISOString(),
            sources: {
              ...base.sources,
              blocks: nextBlocks.length > 0 ? 'mempool.space' : base.sources.blocks,
              mempool: nextCount !== null ? 'mempool.space' : base.sources.mempool,
            },
          };
        });
        setLoading(false);
      };

      ws.onerror = () => {
        // Closed handler handles backoff cleanly
      };

      ws.onclose = () => {
        if (cancelled || !mountedRef.current) return;
        attempt += 1;
        setWsStatus(attempt > 3 ? 'polling' : 'reconnecting');
        const delayMs = Math.min(30_000, 2_000 * Math.pow(1.6, Math.min(attempt, 5)));
        reconnectTimer = window.setTimeout(connectWs, delayMs);
      };
    };

    connectWs();

    return () => {
      cancelled = true;
      window.clearInterval(restTimer);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [active, fetchSnapshot, registerLatestBlock]);

  return {
    snapshot,
    loading,
    error,
    wsStatus,
    blockEventSeq,
    latestEventBlock,
    refresh: () => void fetchSnapshot(),
  };
}
