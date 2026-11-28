import { useEffect, useRef, useState } from 'react';
import type {
  ForcedLiquidationEvent,
  LiquidationWsStatus,
} from '../types/liquidations';

export const BINANCE_FORCE_ORDER_WS_URL =
  'wss://fstream.binance.com/market/ws/!forceOrder@arr';

const MAX_RETENTION_MS = 65 * 60_000; // Keep 65m raw history (> 1h max window)
const MAX_STORED_EVENTS = 5_000;
const BASE_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 30_000;

interface RawBinanceForceOrderEnvelope {
  e?: unknown;
  E?: unknown;
  o?: {
    s?: unknown;
    S?: unknown;
    q?: unknown;
    ap?: unknown;
    T?: unknown;
  };
  data?: RawBinanceForceOrderEnvelope;
}

export function parseBinanceForceOrderPayload(
  rawData: string,
  receivedAtMs = Date.now(),
): ForcedLiquidationEvent[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    return [];
  }

  const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  const results: ForcedLiquidationEvent[] = [];

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const envelope = item as RawBinanceForceOrderEnvelope;
    const payload =
      envelope.data && typeof envelope.data === 'object' ? envelope.data : envelope;

    if (payload.e !== 'forceOrder' || !payload.o || typeof payload.o !== 'object') {
      continue;
    }

    const order = payload.o;
    if (order.s !== 'BTCUSDT') continue;

    if (order.S !== 'SELL' && order.S !== 'BUY') continue;

    const quantityBtc = Number(order.q);
    const priceUsd = Number(order.ap);
    const eventTimeMs = Number(order.T);

    if (
      !Number.isFinite(quantityBtc) ||
      quantityBtc <= 0 ||
      !Number.isFinite(priceUsd) ||
      priceUsd <= 0 ||
      !Number.isFinite(eventTimeMs) ||
      eventTimeMs <= 0
    ) {
      continue;
    }

    const notionalUsd = priceUsd * quantityBtc;
    if (!Number.isFinite(notionalUsd) || notionalUsd <= 0) continue;

    const id = `${order.s}:${order.S}:${eventTimeMs}:${String(order.ap)}:${String(order.q)}`;

    results.push({
      id,
      symbol: 'BTCUSDT',
      rawSide: order.S,
      liquidationSide: order.S === 'SELL' ? 'long_liquidation' : 'short_liquidation',
      priceUsd,
      quantityBtc,
      notionalUsd,
      eventTimeMs,
      receivedAtMs,
    });
  }

  return results;
}

export interface UseBinanceLiquidationsResult {
  rawEvents: ForcedLiquidationEvent[];
  status: LiquidationWsStatus;
  reconnectAttempt: number;
  nextRetryInSec: number | null;
  lastError: string | null;
  connectedSinceMs: number | null;
  lastEventAtMs: number | null;
  nowMs: number;
}

export function useBinanceLiquidations(): UseBinanceLiquidationsResult {
  const [rawEvents, setRawEvents] = useState<ForcedLiquidationEvent[]>([]);
  const [status, setStatus] = useState<LiquidationWsStatus>('connecting');
  const [reconnectAttempt, setReconnectAttempt] = useState<number>(0);
  const [nextRetryInSec, setNextRetryInSec] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [connectedSinceMs, setConnectedSinceMs] = useState<number | null>(null);
  const [lastEventAtMs, setLastEventAtMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const seenIdsRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    let disposed = false;
    let activeWs: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let countdownTimer: number | null = null;
    let attempt = 0;

    const clearReconnectTimers = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (countdownTimer !== null) {
        window.clearInterval(countdownTimer);
        countdownTimer = null;
      }
    };

    const pruneSeenIds = (cutoffMs: number) => {
      const seen = seenIdsRef.current;
      for (const [key, ts] of seen.entries()) {
        if (ts < cutoffMs) {
          seen.delete(key);
        }
      }
    };

    const connect = () => {
      if (disposed) return;
      clearReconnectTimers();
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      setNextRetryInSec(null);

      let ws: WebSocket;
      try {
        ws = new WebSocket(BINANCE_FORCE_ORDER_WS_URL);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'WebSocket 생성 실패';
        setLastError(msg);
        scheduleReconnect();
        return;
      }

      activeWs = ws;

      ws.onopen = () => {
        if (disposed || activeWs !== ws) return;
        attempt = 0;
        setReconnectAttempt(0);
        setNextRetryInSec(null);
        setLastError(null);
        setStatus('connected');
        setConnectedSinceMs(Date.now());
      };

      ws.onmessage = (event: MessageEvent) => {
        if (disposed || activeWs !== ws) return;
        if (typeof event.data !== 'string') return;

        const now = Date.now();
        const incoming = parseBinanceForceOrderPayload(event.data, now);
        if (incoming.length === 0) return;

        const cutoff = now - MAX_RETENTION_MS;
        const accepted: ForcedLiquidationEvent[] = [];

        for (const item of incoming) {
          if (item.eventTimeMs < cutoff) continue;
          if (seenIdsRef.current.has(item.id)) continue;
          seenIdsRef.current.set(item.id, item.eventTimeMs);
          accepted.push(item);
        }

        if (accepted.length === 0) return;

        setLastEventAtMs(now);
        setNowMs(now);
        setRawEvents((prev) => {
          const filteredPrev = prev.filter((ev) => ev.eventTimeMs >= cutoff);
          const merged = [...filteredPrev, ...accepted].sort(
            (a, b) => a.eventTimeMs - b.eventTimeMs,
          );
          if (merged.length > MAX_STORED_EVENTS) {
            return merged.slice(merged.length - MAX_STORED_EVENTS);
          }
          return merged;
        });
      };

      ws.onerror = () => {
        if (disposed || activeWs !== ws) return;
        setLastError('Binance Futures WebSocket 연결 오류');
      };

      ws.onclose = (closeEvent: CloseEvent) => {
        if (activeWs === ws) {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          activeWs = null;
        }
        if (disposed) return;
        if (closeEvent.code !== 1000 && closeEvent.reason) {
          setLastError(`연결 종료 (${closeEvent.code}: ${closeEvent.reason})`);
        }
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      clearReconnectTimers();

      const expDelay = Math.min(
        MAX_RECONNECT_DELAY_MS,
        BASE_RECONNECT_DELAY_MS * Math.pow(2, attempt),
      );
      const jitter = Math.floor(Math.random() * 350);
      const delayMs = expDelay + jitter;

      attempt += 1;
      setReconnectAttempt(attempt);
      setStatus('reconnecting');

      const retryAt = Date.now() + delayMs;
      setNextRetryInSec(Math.max(1, Math.ceil(delayMs / 1000)));

      countdownTimer = window.setInterval(() => {
        if (disposed) return;
        const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
        setNextRetryInSec(remaining);
      }, 500);

      reconnectTimer = window.setTimeout(() => {
        clearReconnectTimers();
        connect();
      }, delayMs);
    };

    // 1-second clock tick to slide the live time axis & prune expired events cleanly
    const tickTimer = window.setInterval(() => {
      if (disposed) return;
      const now = Date.now();
      const cutoff = now - MAX_RETENTION_MS;
      setNowMs(now);
      pruneSeenIds(cutoff);
      setRawEvents((prev) => {
        if (prev.length === 0) return prev;
        if (prev[0].eventTimeMs >= cutoff) return prev;
        return prev.filter((ev) => ev.eventTimeMs >= cutoff);
      });
    }, 1_000);

    connect();

    return () => {
      disposed = true;
      clearReconnectTimers();
      window.clearInterval(tickTimer);
      if (activeWs) {
        activeWs.onopen = null;
        activeWs.onmessage = null;
        activeWs.onerror = null;
        activeWs.onclose = null;
        try {
          activeWs.close(1000, 'Component unmounted');
        } catch {
          // Ignore close errors during teardown
        }
        activeWs = null;
      }
      setStatus('disconnected');
    };
  }, []);

  return {
    rawEvents,
    status,
    reconnectAttempt,
    nextRetryInSec,
    lastError,
    connectedSinceMs,
    lastEventAtMs,
    nowMs,
  };
}
