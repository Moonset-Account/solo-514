import { Hono } from 'hono';
import { ReportService } from '../services/report.service';
import { successResponse, errorResponse } from '../utils/response';
import { ErrorCode } from '../types';
import { authMiddleware } from '../middleware/auth';

const router = new Hono();
router.use('*', authMiddleware);

router.get('/statistics', async (c) => {
  try {
    const statistics = await ReportService.getStatistics();
    return c.json(successResponse(statistics));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '获取统计数据失败', error), 500);
  }
});

router.get('/audit-logs', async (c) => {
  try {
    const userId = c.req.query('userId');
    const action = c.req.query('action');
    const resourceType = c.req.query('resourceType');
    const startDateStr = c.req.query('startDate');
    const endDateStr = c.req.query('endDate');

    const startDate = startDateStr ? new Date(startDateStr) : undefined;
    const endDate = endDateStr ? new Date(endDateStr) : undefined;

    const logs = await ReportService.getAuditLogs({
      userId,
      action,
      resourceType,
      startDate,
      endDate,
    });

    return c.json(successResponse(logs));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '获取审计日志失败', error), 500);
  }
});

router.get('/export/applications', async (c) => {
  try {
    const status = c.req.query('status');
    const riskLevel = c.req.query('riskLevel');
    const startDateStr = c.req.query('startDate');
    const endDateStr = c.req.query('endDate');

    const startDate = startDateStr ? new Date(startDateStr) : undefined;
    const endDate = endDateStr ? new Date(endDateStr) : undefined;

    const data = await ReportService.exportApplications({
      status,
      riskLevel,
      startDate,
      endDate,
    });

    return c.json(successResponse(data));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '导出数据失败', error), 500);
  }
});

export default router;
