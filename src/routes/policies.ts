import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql } from 'drizzle-orm';
import { frequencyPolicies, type NewFrequencyPolicy } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware(['admin', 'manager']));

const createPolicySchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  type: z.enum(['sms', 'email', 'wechat']),
  maxPerDay: z.number().min(1, '每日最大次数不能小于1').default(1),
  maxPerWeek: z.number().min(1, '每周最大次数不能小于1').default(3),
  maxPerMonth: z.number().min(1, '每月最大次数不能小于1').default(10),
});

const updatePolicySchema = createPolicySchema.partial();

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  type: z.enum(['sms', 'email', 'wechat']).optional(),
  isActive: z.coerce.boolean().optional(),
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
    const { page, pageSize, type, isActive } = c.req.valid('query');

    const conditions = [];
    if (type) conditions.push(eq(frequencyPolicies.type, type));
    if (isActive !== undefined) conditions.push(eq(frequencyPolicies.isActive, isActive));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(frequencyPolicies)
        .where(whereClause)
        .orderBy(desc(frequencyPolicies.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(frequencyPolicies).where(whereClause),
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
  const policy = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();

  if (!policy) {
    throw new AppError(ErrorCodes.NOT_FOUND, '频控策略不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: policy,
  });
});

app.post(
  '/',
  zValidator('json', createPolicySchema, (result, c) => {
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

    const existing = await db
      .select()
      .from(frequencyPolicies)
      .where(and(eq(frequencyPolicies.type, data.type), eq(frequencyPolicies.isActive, true)))
      .get();

    if (existing) {
      throw new AppError(ErrorCodes.CONFLICT, '该类型已有激活的频控策略', 409);
    }

    const newPolicy: NewFrequencyPolicy = {
      ...data,
      isActive: true,
    };

    const result = await db.insert(frequencyPolicies).values(newPolicy).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updatePolicySchema, (result, c) => {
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
    const id = parseInt(c.req.param('id'));
    const data = c.req.valid('json');

    const existing = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '频控策略不存在', 404);
    }

    const result = await db
      .update(frequencyPolicies)
      .set(data)
      .where(eq(frequencyPolicies.id, id))
      .returning()
      .get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '更新成功',
      data: result,
    });
  }
);

app.delete('/:id', async (c) => {
  const id = parseInt(c.req.param('id'));

  const existing = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '频控策略不存在', 404);
  }

  await db.delete(frequencyPolicies).where(eq(frequencyPolicies.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.patch('/:id/toggle', async (c) => {
  const id = parseInt(c.req.param('id'));

  const existing = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '频控策略不存在', 404);
  }

  const result = await db
    .update(frequencyPolicies)
    .set({ isActive: !existing.isActive })
    .where(eq(frequencyPolicies.id, id))
    .returning()
    .get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '状态切换成功',
    data: result,
  });
});

export default app;
