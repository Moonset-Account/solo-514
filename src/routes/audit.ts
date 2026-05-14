import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { auditLogs, type NewAuditLog } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware(['admin', 'manager']));

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  action: z.string().optional(),
  module: z.string().optional(),
  userId: z.coerce.number().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
});

app.get(
  '/',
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
    const { page, pageSize, action, module, userId, startTime, endTime } = c.req.valid('query');

    const conditions = [];
    if (action) conditions.push(eq(auditLogs.action, action));
    if (module) conditions.push(eq(auditLogs.module, module));
    if (userId) conditions.push(eq(auditLogs.userId, userId));
    if (startTime) conditions.push(gte(auditLogs.createdAt, startTime));
    if (endTime) conditions.push(sql`${auditLogs.createdAt} <= ${endTime}`);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(auditLogs)
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(auditLogs).where(whereClause),
    ]);

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '获取成功',
      data: {
        list,
        pagination: {
          page,
          pageSize,
          total: total[0].count,
        },
      },
    });
  }
);

app.get('/:id', async (c) => {
  const id = parseInt(c.req.param('id'));
  const log = await db.select().from(auditLogs).where(eq(auditLogs.id, id)).get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: log,
  });
});

app.get('/statistics/actions', async (c) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [todayStats, weekStats, moduleStats] = await Promise.all([
    db
      .select({
        action: auditLogs.action,
        count: sql<number>`count(*)`,
      })
      .from(auditLogs)
      .where(gte(auditLogs.createdAt, today))
      .groupBy(auditLogs.action),
    db
      .select({
        action: auditLogs.action,
        count: sql<number>`count(*)`,
      })
      .from(auditLogs)
      .where(gte(auditLogs.createdAt, sevenDaysAgo))
      .groupBy(auditLogs.action),
    db
      .select({
        module: auditLogs.module,
        count: sql<number>`count(*)`,
      })
      .from(auditLogs)
      .groupBy(auditLogs.module),
  ]);

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: {
      today: todayStats,
      last7Days: weekStats,
      byModule: moduleStats,
    },
  });
});

export async function createAuditLog(data: Omit<NewAuditLog, 'id' | 'createdAt'>) {
  await db.insert(auditLogs).values({
    ...data,
    createdAt: new Date().toISOString(),
  });
}

export default app;
