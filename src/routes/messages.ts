import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql, gte, lt } from 'drizzle-orm';
import { messages, messageBatches, students, silentRules, frequencyPolicies, templates, auditLogs, type NewMessage, type NewMessageBatch } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';
import { generateMessageId, generateBatchNo, generateIdempotentKey } from '../utils/idempotent';
import { renderTemplate } from '../utils/template';
import { addHours, addMinutes, differenceInMinutes } from 'date-fns';

const app = new Hono();

app.use('*', authMiddleware());

const sendMessageSchema = z.object({
  studentId: z.number().min(1, '学员ID不能为空'),
  templateId: z.number().min(1, '模板ID不能为空'),
  type: z.enum(['sms', 'email', 'wechat']),
  variables: z.record(z.any()).default({}),
  idempotentKey: z.string().optional(),
  scheduledAt: z.string().optional(),
});

const batchSendSchema = z.object({
  studentIds: z.array(z.number()).min(1, '学员ID列表不能为空'),
  templateId: z.number().min(1, '模板ID不能为空'),
  type: z.enum(['sms', 'email', 'wechat']),
  scheduledAt: z.string().optional(),
  throttleSeconds: z.number().min(0).default(0),
});

const retrySchema = z.object({
  maxRetries: z.number().min(1).default(3),
});

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  studentId: z.coerce.number().optional(),
  type: z.enum(['sms', 'email', 'wechat']).optional(),
  status: z.enum(['pending', 'sent', 'delivered', 'failed', 'cancelled', 'retried']).optional(),
  batchId: z.coerce.number().optional(),
});

async function checkFrequencyLimit(studentId: number, type: 'sms' | 'email' | 'wechat'): Promise<{ allowed: boolean; limit: number; current: number }> {
  const policy = await db.select().from(frequencyPolicies).where(and(eq(frequencyPolicies.type, type), eq(frequencyPolicies.isActive, true))).get();
  
  if (!policy) return { allowed: true, limit: 999, current: 0 };

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const [dayStats] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(messages).where(and(eq(messages.studentId, studentId), eq(messages.type, type), gte(messages.createdAt, startOfDay))),
  ]);

  const current = dayStats[0].count;
  return {
    allowed: current < (policy.maxPerDay || 999),
    limit: policy.maxPerDay || 999,
    current,
  };
}

async function checkSilentRule(studentId: number, phone?: string): Promise<{ isSilent: boolean; rule?: typeof silentRules.$inferSelect }> {
  const now = new Date().toISOString();
  const rule = await db
    .select()
    .from(silentRules)
    .where(
      and(
        eq(silentRules.isActive, true),
        gte(silentRules.endDate, now),
        sql`${silentRules.startDate} <= ${now}`,
        sql`(${silentRules.studentId} = ${studentId} OR ${silentRules.phone} = ${phone || ''})`
      )
    )
    .get();

  return { isSilent: !!rule, rule };
}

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
    const { page, pageSize, studentId, type, status, batchId } = c.req.valid('query');

    const conditions = [];
    if (studentId) conditions.push(eq(messages.studentId, studentId));
    if (type) conditions.push(eq(messages.type, type));
    if (status) conditions.push(eq(messages.status, status));
    if (batchId) conditions.push(eq(messages.batchId, batchId));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(messages)
        .where(whereClause)
        .orderBy(desc(messages.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(messages).where(whereClause),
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
  const message = await db.select().from(messages).where(eq(messages.id, id)).get();

  if (!message) {
    throw new AppError(ErrorCodes.NOT_FOUND, '消息不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: message,
  });
});

app.post(
  '/send',
  zValidator('json', sendMessageSchema, (result, c) => {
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
    const user = c.get('user');
    const { studentId, templateId, type, variables, idempotentKey, scheduledAt } = c.req.valid('json');

    const student = await db.select().from(students).where(eq(students.id, studentId)).get();
    if (!student) {
      throw new AppError(ErrorCodes.STUDENT_NOT_FOUND, '学员不存在', 404);
    }

    const template = await db.select().from(templates).where(eq(templates.id, templateId)).get();
    if (!template) {
      throw new AppError(ErrorCodes.TEMPLATE_NOT_FOUND, '模板不存在', 404);
    }
    if (template.status !== 'active') {
      throw new AppError(ErrorCodes.TEMPLATE_NOT_ACTIVE, '模板未激活', 400);
    }

    const silentCheck = await checkSilentRule(studentId, student.phone);
    if (silentCheck.isSilent) {
      throw new AppError(ErrorCodes.SILENT_RULE_ACTIVE, `学员处于静默期: ${silentCheck.rule?.name}`, 400);
    }

    const freqCheck = await checkFrequencyLimit(studentId, type as 'sms' | 'email' | 'wechat');
    if (!freqCheck.allowed) {
      throw new AppError(
        ErrorCodes.FREQUENCY_LIMIT_EXCEEDED,
        `发送频率超限: 今日已发送 ${freqCheck.current}/${freqCheck.limit} 条`,
        400
      );
    }

    const finalIdempotentKey = idempotentKey || generateIdempotentKey(templateId, studentId, type);
    const existingMessage = await db.select().from(messages).where(eq(messages.idempotentKey, finalIdempotentKey)).get();
    if (existingMessage) {
      return c.json({
        code: ErrorCodes.IDEMPOTENT_KEY_EXISTS,
        message: '消息已发送（幂等校验通过）',
        data: existingMessage,
      });
    }

    const renderedContent = renderTemplate(template.content, { ...variables, ...student });
    const renderedSubject = template.subject ? renderTemplate(template.subject, { ...variables, ...student }) : undefined;

    const recipient = type === 'sms' ? student.phone : type === 'email' ? (student.email || '') : student.phone;

    const newMessage: NewMessage = {
      messageId: generateMessageId(),
      studentId,
      templateId,
      type,
      recipient,
      subject: renderedSubject,
      content: renderedContent,
      idempotentKey: finalIdempotentKey,
      status: scheduledAt ? 'pending' : 'sent',
      sentAt: scheduledAt ? undefined : new Date().toISOString(),
      maxRetries: 3,
      createdBy: user.id,
    };

    const result = await db.insert(messages).values(newMessage).returning().get();

    await db.insert(auditLogs).values({
      action: 'MESSAGE_SENT',
      module: 'MESSAGES',
      description: `发送消息: ${result.messageId}, 类型: ${type}, 学员: ${student.name}`,
      userId: user.id,
      createdAt: new Date().toISOString(),
    });

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: scheduledAt ? '消息已排期' : '消息发送成功',
      data: result,
    });
  }
);

app.post(
  '/batch',
  zValidator('json', batchSendSchema, (result, c) => {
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
    const user = c.get('user');
    const { studentIds, templateId, type, scheduledAt, throttleSeconds } = c.req.valid('json');

    const template = await db.select().from(templates).where(eq(templates.id, templateId)).get();
    if (!template) {
      throw new AppError(ErrorCodes.TEMPLATE_NOT_FOUND, '模板不存在', 404);
    }
    if (template.status !== 'active') {
      throw new AppError(ErrorCodes.TEMPLATE_NOT_ACTIVE, '模板未激活', 400);
    }

    const batchNo = generateBatchNo();
    const batch = await db
      .insert(messageBatches)
      .values({
        batchNo,
        templateId,
        totalCount: studentIds.length,
        successCount: 0,
        failedCount: 0,
        status: 'pending',
        scheduledAt: scheduledAt || new Date().toISOString(),
        createdBy: user.id,
      } as NewMessageBatch)
      .returning()
      .get();

    let successCount = 0;
    let failedCount = 0;

    for (let i = 0; i < studentIds.length; i++) {
      const studentId = studentIds[i];
      try {
        const student = await db.select().from(students).where(eq(students.id, studentId)).get();
        if (!student) {
          failedCount++;
          continue;
        }

        const silentCheck = await checkSilentRule(studentId, student.phone);
        const freqCheck = await checkFrequencyLimit(studentId, type as 'sms' | 'email' | 'wechat');
        if (silentCheck.isSilent || !freqCheck.allowed) {
          failedCount++;
          continue;
        }

        const renderedContent = renderTemplate(template.content, student);
        const renderedSubject = template.subject ? renderTemplate(template.subject, student) : undefined;
        const recipient = type === 'sms' ? student.phone : type === 'email' ? (student.email || '') : student.phone;

        await db.insert(messages).values({
          messageId: generateMessageId(),
          batchId: batch.id,
          studentId,
          templateId,
          type,
          recipient,
          subject: renderedSubject,
          content: renderedContent,
          idempotentKey: generateIdempotentKey(templateId, studentId, type, Date.now() + i),
          status: scheduledAt ? 'pending' : 'sent',
          sentAt: scheduledAt ? undefined : new Date().toISOString(),
          maxRetries: 3,
          createdBy: user.id,
        } as NewMessage);

        successCount++;

        if (throttleSeconds > 0 && i < studentIds.length - 1) {
          await new Promise(resolve => setTimeout(resolve, throttleSeconds * 1000));
        }
      } catch (error) {
        failedCount++;
      }
    }

    await db
      .update(messageBatches)
      .set({
        successCount,
        failedCount,
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
      })
      .where(eq(messageBatches.id, batch.id));

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '批量发送完成',
      data: {
        batchId: batch.id,
        batchNo,
        totalCount: studentIds.length,
        successCount,
        failedCount,
      },
    });
  }
);

app.post('/:id/retry', async (c) => {
  const id = parseInt(c.req.param('id'));
  const user = c.get('user');
  const body = await c.req.json();
  const { maxRetries } = retrySchema.parse(body);

  const message = await db.select().from(messages).where(eq(messages.id, id)).get();
  if (!message) {
    throw new AppError(ErrorCodes.NOT_FOUND, '消息不存在', 404);
  }

  if (message.status !== 'failed') {
    throw new AppError(ErrorCodes.MESSAGE_CANNOT_RETRY, `只有失败的消息可以重试，当前状态: ${message.status}`, 400);
  }

  const currentRetryCount = message.retryCount || 0;
  if (currentRetryCount >= maxRetries) {
    throw new AppError(
      ErrorCodes.MESSAGE_CANNOT_RETRY,
      `已达到最大重试次数: ${currentRetryCount}/${maxRetries}`,
      400
    );
  }

  const student = await db.select().from(students).where(eq(students.id, message.studentId)).get();
  if (student) {
    const silentCheck = await checkSilentRule(student.id, student.phone);
    if (silentCheck.isSilent) {
      throw new AppError(ErrorCodes.SILENT_RULE_ACTIVE, '学员处于静默期，无法重试', 400);
    }
    const freqCheck = await checkFrequencyLimit(student.id, message.type as 'sms' | 'email' | 'wechat');
    if (!freqCheck.allowed) {
      throw new AppError(ErrorCodes.FREQUENCY_LIMIT_EXCEEDED, '发送频率超限', 400);
    }
  }

  const nextRetryMinutes = Math.min(Math.pow(2, currentRetryCount + 1) * 5, 120);
  const result = await db
    .update(messages)
    .set({
      status: 'retried',
      retryCount: currentRetryCount + 1,
      sentAt: new Date().toISOString(),
      nextRetryAt: addMinutes(new Date(), nextRetryMinutes).toISOString(),
    })
    .where(eq(messages.id, id))
    .returning()
    .get();

  await db.insert(auditLogs).values({
    action: 'MESSAGE_RETRIED',
    module: 'MESSAGES',
    description: `重试消息: ${message.messageId}, 第 ${currentRetryCount + 1} 次重试`,
    userId: user.id,
    createdAt: new Date().toISOString(),
  });

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: `消息重试成功，下次可重试时间: ${nextRetryMinutes} 分钟后`,
    data: result,
  });
});

app.post('/:id/cancel', async (c) => {
  const id = parseInt(c.req.param('id'));
  const user = c.get('user');

  const message = await db.select().from(messages).where(eq(messages.id, id)).get();
  if (!message) {
    throw new AppError(ErrorCodes.NOT_FOUND, '消息不存在', 404);
  }

  if (message.status !== 'pending') {
    throw new AppError(
      ErrorCodes.MESSAGE_CANNOT_RETRY,
      `只有待发送的消息可以撤回，当前状态: ${message.status}`,
      400
    );
  }

  const result = await db
    .update(messages)
    .set({ status: 'cancelled' })
    .where(eq(messages.id, id))
    .returning()
    .get();

  await db.insert(auditLogs).values({
    action: 'MESSAGE_CANCELLED',
    module: 'MESSAGES',
    description: `撤回消息: ${message.messageId}`,
    userId: user.id,
    createdAt: new Date().toISOString(),
  });

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '消息撤回成功',
    data: result,
  });
});

app.get('/batches', async (c) => {
  const batches = await db.select().from(messageBatches).orderBy(desc(messageBatches.createdAt)).limit(20);
  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: batches,
  });
});

app.get('/batches/:id', async (c) => {
  const id = parseInt(c.req.param('id'));
  const batch = await db.select().from(messageBatches).where(eq(messageBatches.id, id)).get();

  if (!batch) {
    throw new AppError(ErrorCodes.NOT_FOUND, '批次不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: batch,
  });
});

app.post('/batches/:id/cancel', async (c) => {
  const id = parseInt(c.req.param('id'));

  const batch = await db.select().from(messageBatches).where(eq(messageBatches.id, id)).get();
  if (!batch) {
    throw new AppError(ErrorCodes.NOT_FOUND, '批次不存在', 404);
  }

  if (batch.status !== 'pending') {
    throw new AppError(ErrorCodes.MESSAGE_CANNOT_RETRY, '只有待处理的批次可以撤回', 400);
  }

  await db.update(messageBatches).set({ status: 'cancelled' }).where(eq(messageBatches.id, id));
  await db.update(messages).set({ status: 'cancelled' }).where(eq(messages.batchId, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '批次撤回成功',
  });
});

export default app;
