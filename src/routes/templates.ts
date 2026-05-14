import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq, and, desc, sql } from 'drizzle-orm';
import { templates, type NewTemplate } from '../db/schema';
import { authMiddleware } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';
import { renderTemplate, extractTemplateVariables, validateTemplateVariables } from '../utils/template';

const app = new Hono();

app.use('*', authMiddleware());

const createTemplateSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  version: z.string().min(1, '版本号不能为空'),
  subject: z.string().min(1, '主题不能为空'),
  content: z.string().min(1, '内容不能为空'),
  type: z.enum(['sms', 'email', 'wechat']),
  variables: z.string().optional(),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
});

const updateTemplateSchema = createTemplateSchema.partial();

const renderSchema = z.object({
  variables: z.record(z.any()),
});

const querySchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(10),
  type: z.enum(['sms', 'email', 'wechat']).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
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
    const { page, pageSize, type, status } = c.req.valid('query');

    const conditions = [];
    if (type) conditions.push(eq(templates.type, type));
    if (status) conditions.push(eq(templates.status, status));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [list, total] = await Promise.all([
      db
        .select()
        .from(templates)
        .where(whereClause)
        .orderBy(desc(templates.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ count: sql<number>`count(*)` }).from(templates).where(whereClause),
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
  const template = await db.select().from(templates).where(eq(templates.id, id)).get();

  if (!template) {
    throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
  }

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取成功',
    data: template,
  });
});

app.post(
  '/',
  zValidator('json', createTemplateSchema, (result, c) => {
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

    const newTemplate: NewTemplate = {
      ...data,
      createdBy: user.id,
    };

    const result = await db.insert(templates).values(newTemplate).returning().get();

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '创建成功',
      data: result,
    });
  }
);

app.put(
  '/:id',
  zValidator('json', updateTemplateSchema, (result, c) => {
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

    const existing = await db.select().from(templates).where(eq(templates.id, id)).get();
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
    }

    const result = await db
      .update(templates)
      .set(data)
      .where(eq(templates.id, id))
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

  const existing = await db.select().from(templates).where(eq(templates.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
  }

  await db.delete(templates).where(eq(templates.id, id));

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '删除成功',
  });
});

app.post(
  '/:id/render',
  zValidator('json', renderSchema, (result, c) => {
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
    const { variables } = c.req.valid('json');

    const template = await db.select().from(templates).where(eq(templates.id, id)).get();
    if (!template) {
      throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
    }

    const validation = validateTemplateVariables(template.content, variables);
    if (!validation.valid) {
      return c.json({
        code: ErrorCodes.VALIDATION_ERROR,
        message: '变量验证失败',
        details: {
          missing: validation.missing,
          extra: validation.extra,
        },
      }, 400);
    }

    const renderedContent = renderTemplate(template.content, variables);
    const renderedSubject = template.subject ? renderTemplate(template.subject, variables) : undefined;

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '渲染成功',
      data: {
        subject: renderedSubject,
        content: renderedContent,
        variables: extractTemplateVariables(template.content),
      },
    });
  }
);

app.get('/:id/variables', async (c) => {
  const id = parseInt(c.req.param('id'));

  const template = await db.select().from(templates).where(eq(templates.id, id)).get();
  if (!template) {
    throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
  }

  const variables = extractTemplateVariables(template.content);

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '获取变量成功',
    data: {
      variables,
    },
  });
});

app.patch('/:id/status', async (c) => {
  const id = parseInt(c.req.param('id'));
  const body = await c.req.json();
  const { status } = z.object({ status: z.enum(['draft', 'active', 'archived']) }).parse(body);

  const existing = await db.select().from(templates).where(eq(templates.id, id)).get();
  if (!existing) {
    throw new AppError(ErrorCodes.NOT_FOUND, '模板不存在', 404);
  }

  const result = await db
    .update(templates)
    .set({ status })
    .where(eq(templates.id, id))
    .returning()
    .get();

  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '状态更新成功',
    data: result,
  });
});

export default app;
