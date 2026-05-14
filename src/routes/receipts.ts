import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { deliveryReceipts, notificationLogs, auditLogs } from '../db/schema';
import { eq, and, desc, count, gte, lte } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/receipts' });

const queryReceiptsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  notificationId: z.string().optional(),
  status: z.enum(['delivered', 'read', 'clicked', 'bounced', 'failed', 'unknown']).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

const createReceiptSchema = z.object({
  notificationId: z.string().min(1, '通知ID不能为空'),
  status: z.enum(['delivered', 'read', 'clicked', 'bounced', 'failed', 'unknown']),
  providerResponse: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryReceiptsSchema), async (ctx: AuthContext) => {
  const { page, pageSize, notificationId, status, startDate, endDate } = ctx.query as unknown as z.infer<typeof queryReceiptsSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (notificationId) whereConditions.push(eq(deliveryReceipts.notificationId, notificationId));
  if (status) whereConditions.push(eq(deliveryReceipts.status, status));
  if (startDate) whereConditions.push(gte(deliveryReceipts.receivedAt, new Date(startDate)));
  if (endDate) whereConditions.push(lte(deliveryReceipts.receivedAt, new Date(endDate)));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(deliveryReceipts).where(and(...whereConditions)).get(),
    db.select({
      receipt: deliveryReceipts,
      notification: notificationLogs,
    }).from(deliveryReceipts)
      .leftJoin(notificationLogs, eq(deliveryReceipts.notificationId, notificationLogs.id))
      .where(and(...whereConditions))
      .orderBy(desc(deliveryReceipts.receivedAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const receipt = await db.select({
    receipt: deliveryReceipts,
    notification: notificationLogs,
  }).from(deliveryReceipts)
    .leftJoin(notificationLogs, eq(deliveryReceipts.notificationId, notificationLogs.id))
    .where(eq(deliveryReceipts.id, ctx.params.id))
    .get();

  if (!receipt) {
    throw createError.notFound('回执不存在');
  }

  sendSuccess(ctx, receipt);
});

router.post('/webhook', async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createReceiptSchema>;

  const notification = await db.select().from(notificationLogs).where(eq(notificationLogs.id, body.notificationId)).get();
  if (!notification) {
    throw createError.notFound('通知不存在');
  }

  const id = uuidv4();
  const receipt = await db.insert(deliveryReceipts).values({
    id,
    notificationId: body.notificationId,
    status: body.status,
    providerResponse: body.providerResponse,
    metadata: body.metadata ? JSON.stringify(body.metadata) : null,
    receivedAt: new Date(),
  }).returning().get();

  if (body.status === 'delivered' || body.status === 'read' || body.status === 'clicked') {
    await db.update(notificationLogs).set({
      status: 'delivered',
      updatedAt: new Date(),
    }).where(eq(notificationLogs.id, body.notificationId));
  } else if (body.status === 'bounced' || body.status === 'failed') {
    await db.update(notificationLogs).set({
      status: 'failed',
      errorMessage: body.providerResponse,
      updatedAt: new Date(),
    }).where(eq(notificationLogs.id, body.notificationId));
  }

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'receipt_received',
    resourceType: 'receipt',
    resourceId: id,
    userId: ctx.state.user?.userId || 'system',
    ipAddress: ctx.ip,
    newValue: JSON.stringify(receipt),
  });

  sendSuccess(ctx, receipt, undefined, 201);
});

export default router;
