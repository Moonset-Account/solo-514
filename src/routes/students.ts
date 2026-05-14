import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, like, desc, gte, lte, sql } from 'drizzle-orm';
import { students, type NewStudent } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

app.use('*', authMiddleware());

const createStudentSchema = z.object({
  studentNo: z.string().min(1, '学员编号不能为空'),
  name: z.string().min(1, '姓名不能为空'),
  phone: z.string().min(1, '手机号不能为空'),
  email: z.string().email('邮箱格式不正确').optional(),
  courseName: z.string().min(1, '课程名称不能为空'),
  expiryDate: z.string().min(1, '到期日期不能为空'),
  amount: z.number().min(0, '续费金额不能为负数'),
});

const updateStudentSchema = createStudentSchema.partial();

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  keyword: z.string().optional(),
  status: z.enum(['active', 'expired', 'renewed']).optional(),
  minExpiryDate: z.string().optional(),
  maxExpiryDate: z.string().optional(),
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
    const { page, pageSize, keyword, status, minExpiryDate, maxExpiryDate } = c.req.valid('query');

    const conditions = [];
    if (keyword) {
      conditions.push(
        sql`(${students.name} LIKE ${'%' + keyword + '%'} OR ${students.phone} LIKE ${'%' + keyword + '%'} OR ${students.studentNo} LIKE ${'%' + keyword + '%'})`
      );
    }
    if (status) {
      conditions.push(eq(students.status, status));
    }
    if (minExpiryDate) {
      conditions.push(gte(students.expiryDate, minExpiryDate));
    }
    if (maxExpiryDate) {
      conditions.push(lte(students.expiryDate, maxExpiryDate));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(students)
        .where(whereClause)
        .orderBy(desc(students.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(students).where(whereClause),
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
  const student = await db.select().from(students).where(eq(students.id, id)).get();

  if (!student) {
    throw new AppError(ErrorCodes.NOT_FOUND, '学员不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: student,
  });
});

app.post(
  '/',
  zValidator('json', createStudentSchema, (result, c) => {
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

    const existing = await db
      .select()
      .from(students)
      .where(eq(students.studentNo, data.studentNo))
      .get();

    if (existing) {
      throw new AppError(ErrorCodes.CONFLICT, '学员编号已存在', 409);
    }

    const expiryDate = new Date(data.expiryDate);
    const today = new Date();
    const remainingDays = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    const newStudent: NewStudent = {
      ...data,
      remainingDays,
      createdBy: user.id,
    };

    const result = await db.insert(students).values(newStudent).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updateStudentSchema, (result, c) => {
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

    const existing = await db.select().from(students).where(eq(students.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '学员不存在', 404);
    }

    if (data.studentNo && data.studentNo !== existing.studentNo) {
      const duplicate = await db
        .select()
        .from(students)
        .where(eq(students.studentNo, data.studentNo))
        .get();
      if (duplicate) {
        throw new AppError(ErrorCodes.CONFLICT, '学员编号已存在', 409);
      }
    }

    let remainingDays = existing.remainingDays;
    if (data.expiryDate) {
      const expiryDate = new Date(data.expiryDate);
      const today = new Date();
      remainingDays = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }

    const result = await db
      .update(students)
      .set({
        ...data,
        remainingDays,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(students.id, id))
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

  const existing = await db.select().from(students).where(eq(students.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '学员不存在', 404);
  }

  await db.delete(students).where(eq(students.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.patch('/:id/renew', async (c) => {
  const id = parseInt(c.req.param('id'));

  const existing = await db.select().from(students).where(eq(students.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '学员不存在', 404);
  }

  await db
    .update(students)
    .set({
      status: 'renewed',
      updatedAt: new Date().toISOString(),
    })
    .where(eq(students.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '标记续费成功',
  });
});

export default app;
