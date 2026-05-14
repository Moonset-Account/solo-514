import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { receipts, messages, type NewReceipt } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware());

const createReceiptSchema = z.object({
  messageId: z.number().min(1, '消息ID不能为空'),
  receiptType: z.enum(['sent', 'delivered', 'read', 'failed', 'bounced']),
  receiptData: z.record(z.any()).optional(),
});

const webhookSchema = z.array(
  z.object({
    messageId: z.string().min(1, '消息ID不能为空'),
    receiptType: z.enum(['sent', 'delivered', 'read', 'failed', 'bounced']),
    receiptData: z.record(z.any()).optional(),
  })
);

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  messageId: z.coerce.number().optional(),
  receiptType: z.enum(['sent', 'delivered', 'read', 'failed', 'bounced']).optional(),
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
    const { page, pageSize, messageId, receiptType, startTime, endTime } = c.req.valid('query');

    const conditions = [];
    if (messageId) conditions.push(eq(receipts.messageId, messageId));
    if (receiptType) conditions.push(eq(receipts.receiptType, receiptType));
    if (startTime) conditions.push(gte(receipts.receivedAt, startTime));
    if (endTime) conditions.push(sql`${receipts.receivedAt} <= ${endTime}`);

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(receipts)
        .where(whereClause)
        .orderBy(desc(receipts.receivedAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(receipts).where(whereClause),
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
  const receipt = await db.select().from(receipts).where(eq(receipts.id, id)).get();

  if (!receipt) {
    throw new AppError(ErrorCodes.NOT_FOUND, '回执不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: receipt,
  });
});

app.post(
  '/',
  zValidator('json', createReceiptSchema, (result, c) => {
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
    const { messageId, receiptType, receiptData } = c.req.valid('json');

    const message = await db.select().from(messages).where(eq(messages.id, messageId)).get();
    if (!message) {
      throw new AppError(ErrorCodes.NOT_FOUND, '消息不存在', 404);
    }

    const newReceipt: NewReceipt = {
      messageId,
      receiptType,
      receiptData: receiptData ? JSON.stringify(receiptData) : undefined,
      receivedAt: new Date().toISOString(),
    };

    const result = await db.insert(receipts).values(newReceipt).returning().get();

    let messageStatus = message.status;
    if (receiptType === 'delivered') messageStatus = 'delivered';
    else if (receiptType === 'failed' || receiptType === 'bounced') messageStatus = 'failed';
    else if (receiptType === 'sent') messageStatus = 'sent';

    await db
      .update(messages)
      .set({
        status: messageStatus,
        deliveredAt: receiptType === 'delivered' ? new Date().toISOString() : undefined,
        failedAt: receiptType === 'failed' || receiptType === 'bounced' ? new Date().toISOString() : undefined,
      })
      .where(eq(messages.id, messageId));

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '回执创建成功',
      data: result,
    });
  }
);

app.post(
  '/webhook',
  zValidator('json', webhookSchema, (result, c) => {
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
    const data = c.req.valid('json');

    let successCount = 0;
    let failedCount = 0;

    for (const item of data) {
      try {
        const message = await db.select().from(messages).where(eq(messages.messageId, item.messageId)).get();
        if (!message) {
          failedCount++;
          continue;
        }

        const newReceipt: NewReceipt = {
          messageId: message.id,
          receiptType: item.receiptType,
          receiptData: item.receiptData ? JSON.stringify(item.receiptData) : undefined,
          receivedAt: new Date().toISOString(),
        };

        await db.insert(receipts).values(newReceipt);

        let messageStatus = message.status;
        if (item.receiptType === 'delivered') messageStatus = 'delivered';
        else if (item.receiptType === 'failed' || item.receiptType === 'bounced') messageStatus = 'failed';
        else if (item.receiptType === 'sent') messageStatus = 'sent';

        await db
          .update(messages)
          .set({
            status: messageStatus,
            deliveredAt: item.receiptType === 'delivered' ? new Date().toISOString() : undefined,
            failedAt: item.receiptType === 'failed' || item.receiptType === 'bounced' ? new Date().toISOString() : undefined,
          })
          .where(eq(messages.id, message.id));

        successCount++;
      } catch (error) {
        failedCount++;
      }
    }

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '回执处理完成',
      data: {
        successCount,
        failedCount,
      },
    });
  }
);

app.get('/statistics/summary', async (c) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const [todayStats, totalStats] = await Promise.all([
    db
      .select({
        type: receipts.receiptType,
        count: sql<number>`count(*)`,
      })
      .from(receipts)
      .where(gte(receipts.receivedAt, today))
      .groupBy(receipts.receiptType),
    db
      .select({
        type: receipts.receiptType,
        count: sql<number>`count(*)`,
      })
      .from(receipts)
      .groupBy(receipts.receiptType),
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

export default app;
