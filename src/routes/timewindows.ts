import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, desc, sql } from 'drizzle-orm';
import { timeWindows, type NewTimeWindow } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware(['admin', 'manager']));

const createWindowSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  startHour: z.number().min(0).max(23, '开始小时必须在0-23之间'),
  endHour: z.number().min(0).max(23, '结束小时必须在0-23之间'),
  days: z.string().min(1, '日期不能为空'),
});

const updateWindowSchema = createWindowSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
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
    const { page, pageSize, isActive } = c.req.valid('query');

    const whereClause = isActive !== undefined ? eq(timeWindows.isActive, isActive) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(timeWindows)
        .where(whereClause)
        .orderBy(desc(timeWindows.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(timeWindows).where(whereClause),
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
  const window = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();

  if (!window) {
    throw new AppError(ErrorCodes.NOT_FOUND, '时间窗不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: window,
  });
});

app.post(
  '/',
  zValidator('json', createWindowSchema, (result, c) => {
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
    const result = await db.insert(timeWindows).values(data as NewTimeWindow).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updateWindowSchema, (result, c) => {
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

    const existing = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '时间窗不存在', 404);
    }

    const result = await db
      .update(timeWindows)
      .set(data)
      .where(eq(timeWindows.id, id))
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

  const existing = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '时间窗不存在', 404);
  }

  await db.delete(timeWindows).where(eq(timeWindows.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.patch('/:id/toggle', async (c) => {
  const id = parseInt(c.req.param('id'));

  const existing = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '时间窗不存在', 404);
  }

  const result = await db
    .update(timeWindows)
    .set({ isActive: !existing.isActive })
    .where(eq(timeWindows.id, id))
    .returning()
    .get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '状态切换成功',
    data: result,
  });
});

export default app;
