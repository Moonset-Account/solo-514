import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql, gte } from 'drizzle-orm';
import { silentRules, type NewSilentRule } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware(['admin', 'manager']));

const createSilentRuleSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  studentId: z.number().optional(),
  phone: z.string().optional(),
  startDate: z.string().min(1, '开始日期不能为空'),
  endDate: z.string().min(1, '结束日期不能为空'),
  reason: z.string().optional(),
});

const updateSilentRuleSchema = createSilentRuleSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  studentId: z.coerce.number().optional(),
  phone: z.string().optional(),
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
    const { page, pageSize, studentId, phone, isActive } = c.req.valid('query');

    const conditions = [];
    if (studentId) conditions.push(eq(silentRules.studentId, studentId));
    if (phone) conditions.push(eq(silentRules.phone, phone));
    if (isActive !== undefined) conditions.push(eq(silentRules.isActive, isActive));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(silentRules)
        .where(whereClause)
        .orderBy(desc(silentRules.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(silentRules).where(whereClause),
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
  const rule = await db.select().from(silentRules).where(eq(silentRules.id, id)).get();

  if (!rule) {
    throw new AppError(ErrorCodes.NOT_FOUND, '静默规则不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: rule,
  });
});

app.post(
  '/',
  zValidator('json', createSilentRuleSchema, (result, c) => {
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
    const data = c.req.valid('json');

    if (!data.studentId && !data.phone) {
      throw new AppError(ErrorCodes.VALIDATION_ERROR, '学员ID和手机号至少填一个', 400);
    }

    const newRule: NewSilentRule = {
      ...data,
      isActive: true,
      createdBy: user.id,
    };

    const result = await db.insert(silentRules).values(newRule).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updateSilentRuleSchema, (result, c) => {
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

    const existing = await db.select().from(silentRules).where(eq(silentRules.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '静默规则不存在', 404);
    }

    const result = await db
      .update(silentRules)
      .set(data)
      .where(eq(silentRules.id, id))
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

  const existing = await db.select().from(silentRules).where(eq(silentRules.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '静默规则不存在', 404);
  }

  await db.delete(silentRules).where(eq(silentRules.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.patch('/:id/toggle', async (c) => {
  const id = parseInt(c.req.param('id'));

  const existing = await db.select().from(silentRules).where(eq(silentRules.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '静默规则不存在', 404);
  }

  const result = await db
    .update(silentRules)
    .set({ isActive: !existing.isActive })
    .where(eq(silentRules.id, id))
    .returning()
    .get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '状态切换成功',
    data: result,
  });
});

app.get('/check/:studentId', async (c) => {
  const studentId = parseInt(c.req.param('studentId'));
  const now = new Date().toISOString();

  const rules = await db
    .select()
    .from(silentRules)
    .where(
      and(
        eq(silentRules.studentId, studentId),
        eq(silentRules.isActive, true),
        gte(silentRules.endDate, now),
        sql`${silentRules.startDate} <= ${now}`
      )
    );

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '查询成功',
    data: {
      isSilent: rules.length > 0,
      rules,
    },
  });
});

export default app;
