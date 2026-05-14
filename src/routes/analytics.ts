import { Router, Request, Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate, requireRole } from '../middlewares/auth';

const router = Router();

router.use(authenticate);

router.get('/audit-logs', async (req: Request, res: Response) => {
  try {
    const {
      userId,
      action,
      resourceType,
      resourceId,
      startDate,
      endDate,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (userId) where.userId = String(userId);
    if (action) where.action = String(action);
    if (resourceType) where.resourceType = String(resourceType);
    if (resourceId) where.resourceId = String(resourceId);
    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };

    const [list, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { username: true, role: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, channel } = req.query;

    const where: any = {};

    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };
    if (channel) where.channel = String(channel);

    const notifications = await prisma.notification.findMany({
      where,
      select: {
        status: true,
        channel: true,
        isRecalled: true,
        createdAt: true,
      },
    });

    const stats: any = {
      total: notifications.length,
      sent: notifications.filter(n => n.status === 'SENT').length,
      delivered: notifications.filter(n => n.status === 'DELIVERED').length,
      read: notifications.filter(n => n.status === 'READ').length,
      failed: notifications.filter(n => n.status === 'FAILED').length,
      recalled: notifications.filter(n => n.isRecalled).length,
      byChannel: {},
      byStatus: {},
    };

    for (const n of notifications) {
      stats.byChannel[n.channel] = (stats.byChannel[n.channel] || 0) + 1;
      stats.byStatus[n.status] = (stats.byStatus[n.status] || 0) + 1;
    }

    stats.deliveryRate = stats.total > 0 ? stats.delivered / stats.total : 0;
    stats.readRate = stats.total > 0 ? stats.read / stats.total : 0;
    stats.failureRate = stats.total > 0 ? stats.failed / stats.total : 0;

    return sendSuccess(res, stats);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/statistics/daily', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, channel } = req.query;

    const where: any = {};

    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };
    if (channel) where.channel = String(channel);

    const notifications = await prisma.notification.findMany({
      where,
      select: {
        status: true,
        channel: true,
        isRecalled: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const dailyStats: Record<string, any> = {};

    for (const n of notifications) {
      const date = n.createdAt.toISOString().split('T')[0];
      if (!dailyStats[date]) {
        dailyStats[date] = {
          date,
          total: 0,
          sent: 0,
          delivered: 0,
          read: 0,
          failed: 0,
          recalled: 0,
        };
      }
      dailyStats[date].total++;
      if (n.status === 'SENT') dailyStats[date].sent++;
      if (n.status === 'DELIVERED') dailyStats[date].delivered++;
      if (n.status === 'READ') dailyStats[date].read++;
      if (n.status === 'FAILED') dailyStats[date].failed++;
      if (n.isRecalled) dailyStats[date].recalled++;
    }

    const sortedStats = Object.values(dailyStats).sort((a, b) => a.date.localeCompare(b.date));

    return sendSuccess(res, sortedStats);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/statistics/subjects', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, top = 10 } = req.query;

    const where: any = {};

    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };

    const notifications = await prisma.notification.findMany({
      where,
      include: { subject: true },
    });

    const subjectStats: Record<string, any> = {};

    for (const n of notifications) {
      const subjectId = n.subjectId;
      if (!subjectStats[subjectId]) {
        subjectStats[subjectId] = {
          subjectId,
          subjectName: n.subject?.name,
          total: 0,
          sent: 0,
          delivered: 0,
          read: 0,
          failed: 0,
        };
      }
      subjectStats[subjectId].total++;
      if (n.status === 'SENT') subjectStats[subjectId].sent++;
      if (n.status === 'DELIVERED') subjectStats[subjectId].delivered++;
      if (n.status === 'READ') subjectStats[subjectId].read++;
      if (n.status === 'FAILED') subjectStats[subjectId].failed++;
    }

    const sortedStats = Object.values(subjectStats)
      .sort((a, b) => b.total - a.total)
      .slice(0, Number(top));

    return sendSuccess(res, sortedStats);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/export/notifications', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, status, channel, format = 'json' } = req.query;

    const where: any = {};

    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };
    if (status) where.status = String(status);
    if (channel) where.channel = String(channel);

    const notifications = await prisma.notification.findMany({
      where,
      include: {
        subject: { select: { name: true, phone: true, idCard: true } },
        template: { select: { name: true, channel: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = notifications.map(n => ({
      id: n.id,
      subjectName: n.subject?.name,
      subjectPhone: n.subject?.phone,
      templateName: n.template?.name,
      channel: n.channel,
      renderedContent: n.renderedContent,
      recipient: n.recipient,
      status: n.status,
      isRecalled: n.isRecalled,
      isManual: n.isManual,
      retryCount: n.retryCount,
      sentAt: n.sentAt?.toISOString(),
      deliveredAt: n.deliveredAt?.toISOString(),
      readAt: n.readAt?.toISOString(),
      recalledAt: n.recalledAt?.toISOString(),
      createdAt: n.createdAt.toISOString(),
    }));

    if (format === 'csv') {
      const headers = Object.keys(data[0] || {}).join(',');
      const rows = data.map(row =>
        Object.values(row).map(v =>
          v === null || v === undefined ? '' : `"${String(v).replace(/"/g, '""')}"`
        ).join(',')
      );
      const csv = [headers, ...rows].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="notifications.csv"');
      return res.send(csv);
    }

    return sendSuccess(res, data);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/export/audit-logs', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, format = 'json' } = req.query;

    const where: any = {};

    if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(String(startDate)) };
    if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(String(endDate)) };

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { username: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const data = logs.map(log => ({
      id: log.id,
      username: log.user?.username,
      userRole: log.user?.role,
      action: log.action,
      resourceType: log.resourceType,
      resourceId: log.resourceId,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      createdAt: log.createdAt.toISOString(),
    }));

    if (format === 'csv') {
      const headers = Object.keys(data[0] || {}).join(',');
      const rows = data.map(row =>
        Object.values(row).map(v =>
          v === null || v === undefined ? '' : `"${String(v).replace(/"/g, '""')}"`
        ).join(',')
      );
      const csv = [headers, ...rows].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="audit-logs.csv"');
      return res.send(csv);
    }

    return sendSuccess(res, data);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
