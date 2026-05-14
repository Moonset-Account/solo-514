import Router from 'koa-router';
import { z } from 'zod';
import { db } from '../db';
import { notificationLogs, elders, visitAppointments } from '../db/schema';
import { eq, and, gte, lte, count, sql, desc } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';

const router = new Router({ prefix: '/api/statistics' });

const queryStatisticsSchema = z.object({
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

router.use(authenticate);

router.get('/overview', validateQuery(queryStatisticsSchema), async (ctx: AuthContext) => {
  const { startDate, endDate } = ctx.query as z.infer<typeof queryStatisticsSchema>;

  const now = new Date();
  const defaultStartDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const actualStartDate = startDate ? new Date(startDate) : defaultStartDate;
  const actualEndDate = endDate ? new Date(endDate) : now;

  const whereConditions = [
    gte(notificationLogs.createdAt, actualStartDate),
    lte(notificationLogs.createdAt, actualEndDate),
  ];

  const [
    totalNotifications,
    sentNotifications,
    deliveredNotifications,
    failedNotifications,
    revokedNotifications,
  ] = await Promise.all([
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions)).get(),
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions, eq(notificationLogs.status, 'sent'))).get(),
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions, eq(notificationLogs.status, 'delivered'))).get(),
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions, eq(notificationLogs.status, 'failed'))).get(),
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions, eq(notificationLogs.status, 'revoked'))).get(),
  ]);

  const channelStats = await db.select({
    channel: notificationLogs.channel,
    count: count(),
  }).from(notificationLogs)
    .where(and(...whereConditions))
    .groupBy(notificationLogs.channel)
    .all();

  const deliveryRate = totalNotifications?.count ? ((sentNotifications?.count || 0) / totalNotifications.count * 100).toFixed(2) : '0';

  sendSuccess(ctx, {
    period: {
      startDate: actualStartDate,
      endDate: actualEndDate,
    },
    total: totalNotifications?.count || 0,
    sent: sentNotifications?.count || 0,
    delivered: deliveredNotifications?.count || 0,
    failed: failedNotifications?.count || 0,
    revoked: revokedNotifications?.count || 0,
    deliveryRate: `${deliveryRate}%`,
    channelBreakdown: channelStats,
  });
});

router.get('/notifications-by-day', validateQuery(queryStatisticsSchema), async (ctx: AuthContext) => {
  const { startDate, endDate } = ctx.query as z.infer<typeof queryStatisticsSchema>;

  const now = new Date();
  const defaultStartDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const actualStartDate = startDate ? new Date(startDate) : defaultStartDate;
  const actualEndDate = endDate ? new Date(endDate) : now;

  const result = await db.select({
    date: sql<string>`DATE(${notificationLogs.createdAt})`,
    count: count(),
    channel: notificationLogs.channel,
  }).from(notificationLogs)
    .where(and(
      gte(notificationLogs.createdAt, actualStartDate),
      lte(notificationLogs.createdAt, actualEndDate)
    ))
    .groupBy(sql`DATE(${notificationLogs.createdAt})`, notificationLogs.channel)
    .orderBy(sql`DATE(${notificationLogs.createdAt})`)
    .all();

  sendSuccess(ctx, result);
});

router.get('/elder-appointments', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const result = await db.select({
    elderId: elders.id,
    elderName: elders.name,
    appointmentCount: count(visitAppointments.id),
  }).from(elders)
    .leftJoin(visitAppointments, eq(elders.id, visitAppointments.elderId))
    .groupBy(elders.id, elders.name)
    .orderBy(desc(count(visitAppointments.id)))
    .limit(10)
    .all();

  sendSuccess(ctx, result);
});

router.get('/export-csv', requireRole('admin'), async (ctx: AuthContext) => {
  const notifications = await db.select().from(notificationLogs).orderBy(desc(notificationLogs.createdAt)).limit(1000).all();

  const headers = ['ID', '模板ID', '渠道', '接收人', '状态', '发送时间', '创建时间'];
  const rows = notifications.map(n => [
    n.id,
    n.templateId || '',
    n.channel,
    n.recipient,
    n.status,
    n.sentAt ? new Date(n.sentAt).toISOString() : '',
    n.createdAt ? new Date(n.createdAt).toISOString() : '',
  ]);

  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

  ctx.set('Content-Type', 'text/csv; charset=utf-8');
  ctx.set('Content-Disposition', `attachment; filename="notifications-${Date.now()}.csv"`);
  ctx.body = csv;
});

router.get('/export-json', requireRole('admin'), async (ctx: AuthContext) => {
  const notifications = await db.select().from(notificationLogs).orderBy(desc(notificationLogs.createdAt)).limit(1000).all();

  ctx.set('Content-Type', 'application/json; charset=utf-8');
  ctx.set('Content-Disposition', `attachment; filename="notifications-${Date.now()}.json"`);
  ctx.body = JSON.stringify(notifications, null, 2);
});

export default router;
