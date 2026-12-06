import type { DatDashboardResponse } from '../types/dat';

export async function fetchDatOverview(forceRefresh = false): Promise<DatDashboardResponse> {
  const url = forceRefresh ? '/api/dat/overview?refresh=1' : '/api/dat/overview';
  const res = await fetch(url);
  if (!res.ok) {
    const errPayload = await res.json().catch(() => null);
    throw new Error(errPayload?.message ?? `DAT API HTTP ${res.status}`);
  }
  return (await res.json()) as DatDashboardResponse;
}
