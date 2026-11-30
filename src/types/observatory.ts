export interface ObservatoryBlock {
  height: number;
  id: string;
  timestamp: number;
  txCount: number;
  sizeBytes: number;
  weight: number;
  poolName: string | null;
  medianFee: number | null;
  totalFeesSat: number | null;
  avgFeeRate: number | null;
}

export interface ObservatoryMempoolBlock {
  blockVSize: number;
  nTx: number;
  medianFee: number;
  totalFees: number;
}

export interface ObservatoryRecentTx {
  txid: string;
  fee: number;
  vsize: number;
  value: number;
}

export interface ObservatoryMempoolStats {
  count: number | null;
  vsizeBytes: number | null;
  totalFeeBtc: number | null;
  vBytesPerSecond: number | null;
  feeHistogram: Array<[number, number]>;
  mempoolBlocks: ObservatoryMempoolBlock[];
  recentTxs: ObservatoryRecentTx[];
}

export interface ObservatoryFeeMarket {
  fastestFee: number | null;
  halfHourFee: number | null;
  hourFee: number | null;
  economyFee: number | null;
  minimumFee: number | null;
}

export interface ObservatoryNetworkMetrics {
  hashrateEh: number | null;
  difficultyT: number | null;
  avgBlockIntervalSec: number | null;
  totalNodes: number | null;
  reachableNodes: number | null;
  bitnodesTimestamp: number | null;
  nodesAvailable: boolean;
}

export interface ObservatoryNodePoint {
  id: number;
  lat: number;
  lon: number;
}

export interface ObservatorySnapshot {
  blocks: ObservatoryBlock[];
  mempool: ObservatoryMempoolStats;
  fees: ObservatoryFeeMarket;
  network: ObservatoryNetworkMetrics;
  nodes: ObservatoryNodePoint[];
  fetchedAt: string;
  sources: {
    blocks: 'mempool.space' | 'bitcoin-rpc' | 'unavailable';
    mempool: 'mempool.space' | 'bitcoin-rpc' | 'unavailable';
    nodes: 'bitnodes.io' | 'unavailable';
  };
}

export type ObservatorySelection =
  | { kind: 'block'; block: ObservatoryBlock }
  | { kind: 'node'; node: ObservatoryNodePoint; nearbyCount: number };
