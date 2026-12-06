import { Router } from 'express';
import { DAT_COMPANY_REGISTRY, type DatService } from './datService.ts';

const ALLOWED_COMPANY_IDS = new Set(DAT_COMPANY_REGISTRY.map((c) => c.id));

export function createDatRouter(datService: DatService): Router {
  const router = Router();

  router.get('/overview', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const data = await datService.getDashboard(forceRefresh);
      res.json(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'DAT 데이터 조회 실패';
      res.status(502).json({
        error: 'DAT_UPSTREAM_ERROR',
        message,
        timestamp: new Date().toISOString(),
      });
    }
  });

  router.get('/company/:id', async (req, res) => {
    const companyId = String(req.params.id ?? '').toLowerCase();
    if (!ALLOWED_COMPANY_IDS.has(companyId)) {
      res.status(404).json({
        error: 'DAT_COMPANY_NOT_FOUND',
        message: '등록되지 않은 DAT 기업입니다.',
      });
      return;
    }

    try {
      const forceRefresh = req.query.refresh === '1';
      const data = await datService.getDashboard(forceRefresh);
      const summary = data.companies.find((c) => c.id === companyId) ?? null;
      const detail = data.detailsById[companyId] ?? null;
      if (!summary || !detail) {
        res.status(404).json({
          error: 'DAT_COMPANY_DATA_MISSING',
          message: '해당 기업 데이터를 찾을 수 없습니다.',
        });
        return;
      }
      res.json({
        fetchedAt: data.fetchedAt,
        btcSpotUsd: data.btcSpotUsd,
        summary,
        detail,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'DAT 기업 상세 조회 실패';
      res.status(502).json({
        error: 'DAT_UPSTREAM_ERROR',
        message,
      });
    }
  });

  return router;
}
