import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { retryQueue, notificationLogs, auditLogs } from '../db/schema';
import { eq, and, desc, count, gte, lte } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/retry-queue' });

const queryRetryQueueSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  notificationId: z.string().optional(),
  status: z.enum(['pending', 'processing', 'completed', 'cancelled']).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryRetryQueueSchema), async (ctx: AuthContext) => {
  const { page, pageSize, notificationId, status, startDate, endDate } = ctx.query as unknown as z.infer<typeof queryRetryQueueSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (notificationId) whereConditions.push(eq(retryQueue.notificationId, notificationId));
  if (status) whereConditions.push(eq(retryQueue.status, status));
  if (startDate) whereConditions.push(gte(retryQueue.createdAt, new Date(startDate)));
  if (endDate) whereConditions.push(lte(retryQueue.createdAt, new Date(endDate)));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(retryQueue).where(and(...whereConditions)).get(),
    db.select({
      retry: retryQueue,
      notification: notificationLogs,
    }).from(retryQueue)
      .leftJoin(notificationLogs, eq(retryQueue.notificationId, notificationLogs.id))
      .where(and(...whereConditions))
      .orderBy(desc(retryQueue.scheduledAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const retry = await db.select({
    retry: retryQueue,
    notification: notificationLogs,
  }).from(retryQueue)
    .leftJoin(notificationLogs, eq(retryQueue.notificationId, notificationLogs.id))
    .where(eq(retryQueue.id, ctx.params.id))
    .get();

  if (!retry) {
    throw createError.notFound('重试任务不存在');
  }

  sendSuccess(ctx, retry);
});

router.post('/:id/cancel', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(retryQueue).where(eq(retryQueue.id, id)).get();
  if (!existing) {
    throw createError.notFound('重试任务不存在');
  }

  if (existing.status !== 'pending') {
    throw createError.badRequest('只有待处理的重试任务可以取消');
  }

  const updated = await db.update(retryQueue).set({
    status: 'cancelled',
  }).where(eq(retryQueue.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'retry_cancelled',
    resourceType: 'retry_queue',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

router.post('/process-due', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const now = new Date();

  const dueItems = await db.select().from(retryQueue).where(and(
    eq(retryQueue.status, 'pending'),
    lte(retryQueue.scheduledAt, now)
  )).all();

  const results = [];
  for (const item of dueItems) {
    const notification = await db.select().from(notificationLogs).where(eq(notificationLogs.id, item.notificationId)).get();
    if (!notification) continue;

    await db.update(retryQueue).set({
      status: 'processing',
    }).where(eq(retryQueue.id, item.id));

    setTimeout(async () => {
      try {
        await db.update(notificationLogs).set({
          status: 'sent',
          sentAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(notificationLogs.id, item.notificationId));

        await db.update(retryQueue).set({
          status: 'completed',
          processedAt: new Date(),
        }).where(eq(retryQueue.id, item.id));
      } catch (err) {
        console.error('处理重试失败:', err);
      }
    }, 100);

    results.push(item);
  }

  sendSuccess(ctx, {
    processedCount: results.length,
    items: results,
  });
});

export default router;
