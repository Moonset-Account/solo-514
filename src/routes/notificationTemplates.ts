import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import Handlebars from 'handlebars';
import { db } from '../db';
import { notificationTemplates, auditLogs } from '../db/schema';
import { eq, and, desc, count } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/notification-templates' });

const createTemplateSchema = z.object({
  name: z.string().min(1, '模板名称不能为空'),
  type: z.enum(['visit_reminder', 'appointment_confirmed', 'appointment_cancelled', 'health_alert', 'general']),
  channel: z.enum(['sms', 'email', 'push']),
  subject: z.string().optional(),
  content: z.string().min(1, '模板内容不能为空'),
  variables: z.array(z.string()).optional(),
});

const updateTemplateSchema = createTemplateSchema.partial();

const renderTemplateSchema = z.object({
  variables: z.record(z.string(), z.any()),
});

const queryTemplatesSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  type: z.enum(['visit_reminder', 'appointment_confirmed', 'appointment_cancelled', 'health_alert', 'general']).optional(),
  channel: z.enum(['sms', 'email', 'push']).optional(),
  isActive: z.coerce.boolean().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryTemplatesSchema), async (ctx: AuthContext) => {
  const { page, pageSize, type, channel, isActive } = ctx.query as unknown as z.infer<typeof queryTemplatesSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (type) whereConditions.push(eq(notificationTemplates.type, type));
  if (channel) whereConditions.push(eq(notificationTemplates.channel, channel));
  if (isActive !== undefined) whereConditions.push(eq(notificationTemplates.isActive, isActive));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(notificationTemplates).where(and(...whereConditions)).get(),
    db.select().from(notificationTemplates).where(and(...whereConditions)).orderBy(desc(notificationTemplates.createdAt)).limit(pageSize).offset(offset).all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const template = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, ctx.params.id)).get();

  if (!template) {
    throw createError.notFound('模板不存在');
  }

  sendSuccess(ctx, template);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createTemplateSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createTemplateSchema>;
  const id = uuidv4();

  const newTemplate = await db.insert(notificationTemplates).values({
    id,
    ...body,
    variables: body.variables ? JSON.stringify(body.variables) : null,
    version: 1,
    isActive: true,
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'template_created',
    resourceType: 'notification_template',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newTemplate),
  });

  sendSuccess(ctx, newTemplate, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateTemplateSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateTemplateSchema>;

  const existing = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, id)).get();
  if (!existing) {
    throw createError.notFound('模板不存在');
  }

  const updated = await db.update(notificationTemplates).set({
    ...body,
    variables: body.variables ? JSON.stringify(body.variables) : existing.variables,
    version: (existing.version || 0) + 1,
    updatedAt: new Date(),
  }).where(eq(notificationTemplates.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'template_updated',
    resourceType: 'notification_template',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

router.post('/:id/render', validateBody(renderTemplateSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const { variables } = ctx.request.body as z.infer<typeof renderTemplateSchema>;

  const template = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, id)).get();
  if (!template) {
    throw createError.notFound('模板不存在');
  }

  try {
    const compiledTemplate = Handlebars.compile(template.content);
    const renderedContent = compiledTemplate(variables);

    let renderedSubject = template.subject;
    if (template.subject) {
      const compiledSubject = Handlebars.compile(template.subject);
      renderedSubject = compiledSubject(variables);
    }

    sendSuccess(ctx, {
      renderedContent,
      renderedSubject,
      originalContent: template.content,
      originalSubject: template.subject,
      variables,
    });
  } catch (err) {
    throw createError.badRequest('模板渲染失败，请检查变量格式', { error: (err as Error).message });
  }
});

router.patch('/:id/activate', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, id)).get();
  if (!existing) {
    throw createError.notFound('模板不存在');
  }

  const updated = await db.update(notificationTemplates).set({
    isActive: true,
    updatedAt: new Date(),
  }).where(eq(notificationTemplates.id, id)).returning().get();

  sendSuccess(ctx, updated);
});

router.patch('/:id/deactivate', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, id)).get();
  if (!existing) {
    throw createError.notFound('模板不存在');
  }

  const updated = await db.update(notificationTemplates).set({
    isActive: false,
    updatedAt: new Date(),
  }).where(eq(notificationTemplates.id, id)).returning().get();

  sendSuccess(ctx, updated);
});

export default router;
