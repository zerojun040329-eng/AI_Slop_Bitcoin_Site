export type ForcedLiquidationSide = 'long_liquidation' | 'short_liquidation';

export interface ForcedLiquidationEvent {
  /** Deterministic deduplication key derived from Binance forceOrder fields */
  id: string;
  symbol: 'BTCUSDT';
  /** Raw Binance order side: SELL closes a long position, BUY closes a short position */
  rawSide: 'SELL' | 'BUY';
  liquidationSide: ForcedLiquidationSide;
  /** Average execution price (o.ap) in USD */
  priceUsd: number;
  /** Order quantity (o.q) in BTC */
  quantityBtc: number;
  /** Notional value in USD: priceUsd * quantityBtc */
  notionalUsd: number;
  /** Event occurrence timestamp (o.T) in epoch milliseconds */
  eventTimeMs: number;
  /** Client receipt timestamp in epoch milliseconds */
  receivedAtMs: number;
}

export type LiquidationTimeRange = '1m' | '5m' | '15m' | '1h';

export const LIQUIDATION_TIME_RANGE_MS: Record<LiquidationTimeRange, number> = {
  '1m': 60_000,
  '5m': 5 * 60_000,
  '15m': 15 * 60_000,
  '1h': 60 * 60_000,
};

export const LIQUIDATION_TIME_RANGE_LABELS: Record<LiquidationTimeRange, string> = {
  '1m': '1분',
  '5m': '5분',
  '15m': '15분',
  '1h': '1시간',
};

export type LiquidationWsStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';
