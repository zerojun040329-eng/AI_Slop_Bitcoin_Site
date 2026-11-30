import type {
  ObservatoryBlock,
  ObservatoryFeeMarket,
  ObservatoryMempoolBlock,
  ObservatoryMempoolStats,
  ObservatoryNetworkMetrics,
  ObservatoryNodePoint,
  ObservatoryRecentTx,
  ObservatorySnapshot,
} from '../../src/types/observatory.ts';

interface MempoolRawBlock {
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

interface MempoolRawInfo {
  count?: number;
  vsize?: number;
  total_fee?: number;
  fee_histogram?: Array<[number, number]>;
}

interface MempoolRawFees {
  fastestFee?: number;
  halfHourFee?: number;
  hourFee?: number;
  economyFee?: number;
  minimumFee?: number;
}

interface MempoolRawMempoolBlock {
  blockVSize?: number;
  nTx?: number;
  medianFee?: number;
  totalFees?: number;
}

interface MempoolRawRecentTx {
  txid?: string;
  fee?: number;
  vsize?: number;
  value?: number;
}

interface MempoolRawHashrate {
  currentHashrate?: number;
  currentDifficulty?: number;
}

interface BitnodesCoordinatesResponse {
  timestamp?: number;
  total_nodes?: number;
  metadata?: {
    reachable_nodes?: number;
  };
  coordinates?: Array<[number, number]>;
}

interface CachedResource<T> {
  value: T;
  expiresAt: number;
  fetchedAt: string;
}

const MAX_GLOBE_NODES = 850;

export class ObservatoryService {
  private readonly cache = new Map<string, CachedResource<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();

  private async fetchJson<T>(url: string, timeoutMs = 10_000): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'bitcoin-observatory/1.0',
        },
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} from ${url}: ${body.slice(0, 120)}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  private async cachedLoad<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>,
  ): Promise<{ value: T | null; fetchedAt: string; error?: string }> {
    const now = Date.now();
    const existing = this.cache.get(key) as CachedResource<T> | undefined;
    if (existing && existing.expiresAt > now) {
      return { value: existing.value, fetchedAt: existing.fetchedAt };
    }

    const active = this.inFlight.get(key) as
      | Promise<{ value: T | null; fetchedAt: string; error?: string }>
      | undefined;
    if (active) return active;

    const job = (async () => {
      try {
        const value = await loader();
        const fetchedAt = new Date().toISOString();
        this.cache.set(key, {
          value,
          expiresAt: Date.now() + ttlMs,
          fetchedAt,
        });
        return { value, fetchedAt };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (existing) {
          return { value: existing.value, fetchedAt: existing.fetchedAt, error: message };
        }
        return { value: null, fetchedAt: new Date().toISOString(), error: message };
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, job);
    return job;
  }

  private async tryBitcoinRpc<T>(method: string, params: unknown[] = []): Promise<T | null> {
    const rpcUrl = process.env.BITCOIN_RPC_URL?.trim();
    if (!rpcUrl) return null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const rpcAuth = process.env.BITCOIN_RPC_AUTH?.trim();
    if (rpcAuth) {
      headers.Authorization = `Basic ${Buffer.from(rpcAuth).toString('base64')}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4_000);
    try {
      const res = await fetch(rpcUrl, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({ jsonrpc: '2.0', id: 'obs', method, params }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { result?: T; error?: unknown };
      if (json.error || json.result === undefined) return null;
      return json.result;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private sampleCoordinates(rawCoords: Array<[number, number]>): ObservatoryNodePoint[] {
    const valid = rawCoords.filter(
      (pair) =>
        Array.isArray(pair) &&
        pair.length >= 2 &&
        Number.isFinite(pair[0]) &&
        Number.isFinite(pair[1]) &&
        pair[0] >= -90 &&
        pair[0] <= 90 &&
        pair[1] >= -180 &&
        pair[1] <= 180,
    );

    if (valid.length <= MAX_GLOBE_NODES) {
      return valid.map(([lat, lon], idx) => ({ id: idx + 1, lat, lon }));
    }

    const sampled: ObservatoryNodePoint[] = [];
    const step = valid.length / MAX_GLOBE_NODES;
    for (let i = 0; i < MAX_GLOBE_NODES; i++) {
      const [lat, lon] = valid[Math.floor(i * step)];
      sampled.push({ id: i + 1, lat, lon });
    }
    return sampled;
  }

  public async getSnapshot(): Promise<ObservatorySnapshot> {
    const [blocksRes, mempoolRes, feesRes, mempoolBlocksRes, recentTxRes, hashrateRes, bitnodesRes, rpcMempool, rpcHashPs] =
      await Promise.all([
        this.cachedLoad('obs:blocks', 15_000, () =>
          this.fetchJson<MempoolRawBlock[]>('https://mempool.space/api/v1/blocks'),
        ),
        this.cachedLoad('obs:mempool', 10_000, () =>
          this.fetchJson<MempoolRawInfo>('https://mempool.space/api/mempool'),
        ),
        this.cachedLoad('obs:fees', 12_000, () =>
          this.fetchJson<MempoolRawFees>('https://mempool.space/api/v1/fees/recommended'),
        ),
        this.cachedLoad('obs:mempoolBlocks', 12_000, () =>
          this.fetchJson<MempoolRawMempoolBlock[]>('https://mempool.space/api/v1/fees/mempool-blocks'),
        ),
        this.cachedLoad('obs:recentTx', 10_000, () =>
          this.fetchJson<MempoolRawRecentTx[]>('https://mempool.space/api/mempool/recent'),
        ),
        this.cachedLoad('obs:hashrate', 600_000, () =>
          this.fetchJson<MempoolRawHashrate>('https://mempool.space/api/v1/mining/hashrate/1w'),
        ),
        this.cachedLoad('obs:bitnodes', 600_000, () =>
          this.fetchJson<BitnodesCoordinatesResponse>(
            'https://bitnodes.io/api/v1/snapshots/latest/?field=coordinates',
            15_000,
          ),
        ),
        this.tryBitcoinRpc<{ size?: number; bytes?: number; total_fee?: number }>('getmempoolinfo'),
        this.tryBitcoinRpc<number>('getnetworkhashps'),
      ]);

    const blocks: ObservatoryBlock[] = Array.isArray(blocksRes.value)
      ? blocksRes.value.slice(0, 10).map((b) => ({
          height: b.height,
          id: b.id,
          timestamp: b.timestamp,
          txCount: b.tx_count,
          sizeBytes: b.size,
          weight: b.weight,
          poolName: b.extras?.pool?.name ?? null,
          medianFee: typeof b.extras?.medianFee === 'number' ? b.extras.medianFee : null,
          totalFeesSat: typeof b.extras?.totalFees === 'number' ? b.extras.totalFees : null,
          avgFeeRate: typeof b.extras?.avgFeeRate === 'number' ? b.extras.avgFeeRate : null,
        }))
      : [];

    let avgBlockIntervalSec: number | null = null;
    if (blocks.length >= 2) {
      const diffs: number[] = [];
      for (let i = 0; i < blocks.length - 1; i++) {
        const dt = blocks[i].timestamp - blocks[i + 1].timestamp;
        if (dt > 0 && dt < 7200) diffs.push(dt);
      }
      if (diffs.length > 0) {
        avgBlockIntervalSec = diffs.reduce((acc, v) => acc + v, 0) / diffs.length;
      }
    }

    const mempoolBlocks: ObservatoryMempoolBlock[] = Array.isArray(mempoolBlocksRes.value)
      ? mempoolBlocksRes.value.slice(0, 6).map((mb) => ({
          blockVSize: mb.blockVSize ?? 0,
          nTx: mb.nTx ?? 0,
          medianFee: mb.medianFee ?? 0,
          totalFees: mb.totalFees ?? 0,
        }))
      : [];

    const recentTxs: ObservatoryRecentTx[] = Array.isArray(recentTxRes.value)
      ? recentTxRes.value
          .filter((tx) => typeof tx.txid === 'string' && Number.isFinite(tx.vsize) && Number.isFinite(tx.fee))
          .slice(0, 10)
          .map((tx) => ({
            txid: tx.txid!,
            fee: tx.fee ?? 0,
            vsize: tx.vsize ?? 1,
            value: tx.value ?? 0,
          }))
      : [];

    const rawMempool = mempoolRes.value;
    const mempool: ObservatoryMempoolStats = {
      count: rpcMempool?.size ?? (typeof rawMempool?.count === 'number' ? rawMempool.count : null),
      vsizeBytes:
        rpcMempool?.bytes ?? (typeof rawMempool?.vsize === 'number' ? rawMempool.vsize : null),
      totalFeeBtc:
        typeof rpcMempool?.total_fee === 'number'
          ? rpcMempool.total_fee
          : typeof rawMempool?.total_fee === 'number'
            ? rawMempool.total_fee / 1e8
            : null,
      vBytesPerSecond: null,
      feeHistogram: Array.isArray(rawMempool?.fee_histogram)
        ? rawMempool.fee_histogram.slice(0, 24)
        : [],
      mempoolBlocks,
      recentTxs,
    };

    const rawFees = feesRes.value;
    const fees: ObservatoryFeeMarket = {
      fastestFee: typeof rawFees?.fastestFee === 'number' ? rawFees.fastestFee : null,
      halfHourFee: typeof rawFees?.halfHourFee === 'number' ? rawFees.halfHourFee : null,
      hourFee: typeof rawFees?.hourFee === 'number' ? rawFees.hourFee : null,
      economyFee: typeof rawFees?.economyFee === 'number' ? rawFees.economyFee : null,
      minimumFee: typeof rawFees?.minimumFee === 'number' ? rawFees.minimumFee : null,
    };

    const bitnodesRaw = bitnodesRes.value;
    const nodes = Array.isArray(bitnodesRaw?.coordinates)
      ? this.sampleCoordinates(bitnodesRaw.coordinates)
      : [];

    const hashrateEh =
      typeof rpcHashPs === 'number' && rpcHashPs > 0
        ? rpcHashPs / 1e18
        : typeof hashrateRes.value?.currentHashrate === 'number' && hashrateRes.value.currentHashrate > 0
          ? hashrateRes.value.currentHashrate / 1e18
          : null;

    const difficultyT =
      typeof hashrateRes.value?.currentDifficulty === 'number' && hashrateRes.value.currentDifficulty > 0
        ? hashrateRes.value.currentDifficulty / 1e12
        : null;

    const network: ObservatoryNetworkMetrics = {
      hashrateEh,
      difficultyT,
      avgBlockIntervalSec,
      totalNodes: typeof bitnodesRaw?.total_nodes === 'number' ? bitnodesRaw.total_nodes : null,
      reachableNodes:
        typeof bitnodesRaw?.metadata?.reachable_nodes === 'number'
          ? bitnodesRaw.metadata.reachable_nodes
          : null,
      bitnodesTimestamp: typeof bitnodesRaw?.timestamp === 'number' ? bitnodesRaw.timestamp : null,
      nodesAvailable: nodes.length > 0,
    };

    return {
      blocks,
      mempool,
      fees,
      network,
      nodes,
      fetchedAt: new Date().toISOString(),
      sources: {
        blocks: blocks.length > 0 ? 'mempool.space' : 'unavailable',
        mempool: rpcMempool ? 'bitcoin-rpc' : mempool.count !== null ? 'mempool.space' : 'unavailable',
        nodes: nodes.length > 0 ? 'bitnodes.io' : 'unavailable',
      },
    };
  }
}
