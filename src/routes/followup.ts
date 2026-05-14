import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql } from 'drizzle-orm';
import { followUpPlans, type NewFollowUpPlan } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware());

const createPlanSchema = z.object({
  studentId: z.number().min(1, '学员ID不能为空'),
  planDate: z.string().min(1, '计划日期不能为空'),
  windowStart: z.string().min(1, '时间窗开始不能为空'),
  windowEnd: z.string().min(1, '时间窗结束不能为空'),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  notes: z.string().optional(),
  assignedTo: z.number().optional(),
});

const updatePlanSchema = createPlanSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  studentId: z.coerce.number().optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']).optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  assignedTo: z.coerce.number().optional(),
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
    const { page, pageSize, studentId, status, priority, assignedTo } = c.req.valid('query');

    const conditions = [];
    if (studentId) conditions.push(eq(followUpPlans.studentId, studentId));
    if (status) conditions.push(eq(followUpPlans.status, status));
    if (priority) conditions.push(eq(followUpPlans.priority, priority));
    if (assignedTo) conditions.push(eq(followUpPlans.assignedTo, assignedTo));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(followUpPlans)
        .where(whereClause)
        .orderBy(desc(followUpPlans.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(followUpPlans).where(whereClause),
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
  const plan = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();

  if (!plan) {
    throw new AppError(ErrorCodes.NOT_FOUND, '跟进计划不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: plan,
  });
});

app.post(
  '/',
  zValidator('json', createPlanSchema, (result, c) => {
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
    const result = await db.insert(followUpPlans).values(data as NewFollowUpPlan).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updatePlanSchema, (result, c) => {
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

    const existing = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '跟进计划不存在', 404);
    }

    const result = await db
      .update(followUpPlans)
      .set(data)
      .where(eq(followUpPlans.id, id))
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

  const existing = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '跟进计划不存在', 404);
  }

  await db.delete(followUpPlans).where(eq(followUpPlans.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.patch('/:id/status', async (c) => {
  const id = parseInt(c.req.param('id'));
  const body = await c.req.json();
  const { status } = z.object({ status: z.enum(['pending', 'in_progress', 'completed', 'cancelled']) }).parse(body);

  const existing = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '跟进计划不存在', 404);
  }

  const result = await db
    .update(followUpPlans)
    .set({ status })
    .where(eq(followUpPlans.id, id))
    .returning()
    .get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '状态更新成功',
    data: result,
  });
});

export default app;
