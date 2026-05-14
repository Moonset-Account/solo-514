import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { statistics, messages, students } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware(['admin', 'manager']));

const querySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  type: z.enum(['sms', 'email', 'wechat', 'all']).default('all'),
});

app.get(
  '/overview',
  zValidator('query', querySchema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          code: ErrorCodes.VALIDATION_ERROR,
          message: '参数验证失败',
          details: result.error.issues,
        },
        400
      );
    }
  }),
  async (c) => {
    const { startDate, endDate, type } = c.req.valid('query');

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const start = startDate || today;
    const end = endDate || now.toISOString();

    const conditions = [];
    conditions.push(gte(statistics.date, start));
    conditions.push(sql`${statistics.date} <= ${end}`);
    if (type !== 'all') conditions.push(eq(statistics.type, type));

    const whereClause = and(...conditions);

    const stats = await db
      .select({
        totalSent: sql<number>`sum(${statistics.totalSent})`,
        totalDelivered: sql<number>`sum(${statistics.totalDelivered})`,
        totalFailed: sql<number>`sum(${statistics.totalFailed})`,
        totalOpened: sql<number>`sum(${statistics.totalOpened})`,
        totalRenewed: sql<number>`sum(${statistics.totalRenewed})`,
        renewalAmount: sql<number>`sum(${statistics.renewalAmount})`,
      })
      .from(statistics)
      .where(whereClause);

    const deliveryRate = stats[0].totalSent > 0
      ? ((stats[0].totalDelivered || 0) / stats[0].totalSent)
      : 0;
    const openRate = stats[0].totalDelivered > 0
      ? ((stats[0].totalOpened || 0) / stats[0].totalDelivered)
      : 0;

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '获取成功',
      data: {
        ...stats[0],
        deliveryRate: deliveryRate.toFixed(4),
        openRate: openRate.toFixed(4),
      },
    });
  }
);

app.get('/trend', async (c) => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const trend = await db
    .select({
      date: statistics.date,
      type: statistics.type,
      totalSent: statistics.totalSent,
      totalDelivered: statistics.totalDelivered,
      totalFailed: statistics.totalFailed,
    })
    .from(statistics)
    .where(gte(statistics.date, thirtyDaysAgo))
    .orderBy(statistics.date);

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: trend,
  });
});

app.get('/messages/status', async (c) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const [todayStats, totalStats] = await Promise.all([
    db
      .select({
        status: messages.status,
        count: sql<number>`count(*)`,
      })
      .from(messages)
      .where(gte(messages.createdAt, today))
      .groupBy(messages.status),
    db
      .select({
        status: messages.status,
        count: sql<number>`count(*)`,
      })
      .from(messages)
      .groupBy(messages.status),
  ]);

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: {
      today: todayStats,
      total: totalStats,
    },
  });
});

app.get('/students/renewal', async (c) => {
  const now = new Date();
  const next30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const expiring = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(
      and(
        eq(students.status, 'active'),
        gte(students.expiryDate, now.toISOString()),
        sql`${students.expiryDate} <= ${next30Days}`
      )
    );

  const expired = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(eq(students.status, 'expired'));

  const renewed = await db
    .select({ count: sql<number>`count(*)` })
    .from(students)
    .where(eq(students.status, 'renewed'));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: {
      expiringIn30Days: expiring[0].count,
      expired: expired[0].count,
      renewed: renewed[0].count,
    },
  });
});

app.get('/export/csv', async (c) => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const data = await db
    .select()
    .from(statistics)
    .where(gte(statistics.date, thirtyDaysAgo))
    .orderBy(statistics.date);

  const headers = ['date', 'type', 'totalSent', 'totalDelivered', 'totalFailed', 'totalOpened', 'totalRenewed', 'renewalAmount'];
  const csv = [headers.join(','), ...data.map((row: Record<string, any>) => headers.map(h => String(row[h] ?? '')).join(','))].join('\n');

  return c.text(csv, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="statistics_${now.toISOString().split('T')[0]}.csv`,
  });
});

export default app;
