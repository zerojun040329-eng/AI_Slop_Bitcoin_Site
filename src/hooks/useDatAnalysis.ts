import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDatOverview } from '../api/datApi';
import type { DatDashboardResponse } from '../types/dat';

export interface UseDatAnalysisState {
  data: DatDashboardResponse | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => void;
}

export function useDatAnalysis(enabled: boolean): UseDatAnalysisState {
  const [data, setData] = useState<DatDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const load = useCallback(async (forceRefresh = false) => {
    if (!hasLoadedRef.current) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    try {
      const payload = await fetchDatOverview(forceRefresh);
      setData(payload);
      hasLoadedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'DAT 데이터 조회 실패');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (!hasLoadedRef.current) {
      void load(false);
    }
  }, [enabled, load]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  return {
    data,
    loading,
    refreshing,
    error,
    refresh,
  };
}
