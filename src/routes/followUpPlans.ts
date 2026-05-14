import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { followUpPlans, elders, notificationTemplates, auditLogs } from '../db/schema';
import { eq, and, desc, count, gte } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/follow-up-plans' });

const createFollowUpPlanSchema = z.object({
  elderId: z.string().min(1, '老人ID不能为空'),
  templateId: z.string().optional(),
  planType: z.enum(['visit_reminder', 'health_check', 'family_contact']),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly']),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  nextRunTime: z.coerce.date(),
});

const updateFollowUpPlanSchema = createFollowUpPlanSchema.partial();

const queryFollowUpPlansSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  elderId: z.string().optional(),
  status: z.enum(['active', 'paused', 'completed', 'cancelled']).optional(),
  planType: z.enum(['visit_reminder', 'health_check', 'family_contact']).optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryFollowUpPlansSchema), async (ctx: AuthContext) => {
  const { page, pageSize, elderId, status, planType } = ctx.query as unknown as z.infer<typeof queryFollowUpPlansSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (elderId) whereConditions.push(eq(followUpPlans.elderId, elderId));
  if (status) whereConditions.push(eq(followUpPlans.status, status));
  if (planType) whereConditions.push(eq(followUpPlans.planType, planType));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(followUpPlans).where(and(...whereConditions)).get(),
    db.select({
      plan: followUpPlans,
      elder: elders,
      template: notificationTemplates,
    }).from(followUpPlans)
      .leftJoin(elders, eq(followUpPlans.elderId, elders.id))
      .leftJoin(notificationTemplates, eq(followUpPlans.templateId, notificationTemplates.id))
      .where(and(...whereConditions))
      .orderBy(desc(followUpPlans.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const plan = await db.select({
    plan: followUpPlans,
    elder: elders,
    template: notificationTemplates,
  }).from(followUpPlans)
    .leftJoin(elders, eq(followUpPlans.elderId, elders.id))
    .leftJoin(notificationTemplates, eq(followUpPlans.templateId, notificationTemplates.id))
    .where(eq(followUpPlans.id, ctx.params.id))
    .get();

  if (!plan) {
    throw createError.notFound('跟进计划不存在');
  }

  sendSuccess(ctx, plan);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createFollowUpPlanSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createFollowUpPlanSchema>;
  const id = uuidv4();

  const elder = await db.select().from(elders).where(eq(elders.id, body.elderId)).get();
  if (!elder) throw createError.notFound('老人不存在');

  if (body.templateId) {
    const template = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, body.templateId)).get();
    if (!template) throw createError.notFound('模板不存在');
  }

  const newPlan = await db.insert(followUpPlans).values({
    id,
    ...body,
    startDate: new Date(body.startDate),
    endDate: body.endDate ? new Date(body.endDate) : undefined,
    nextRunTime: new Date(body.nextRunTime),
    status: 'active',
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'follow_up_plan_created',
    resourceType: 'follow_up_plan',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newPlan),
  });

  sendSuccess(ctx, newPlan, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateFollowUpPlanSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateFollowUpPlanSchema>;

  const existing = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();
  if (!existing) {
    throw createError.notFound('跟进计划不存在');
  }

  const updated = await db.update(followUpPlans).set({
    ...body,
    startDate: body.startDate ? new Date(body.startDate) : existing.startDate,
    endDate: body.endDate ? new Date(body.endDate) : existing.endDate,
    nextRunTime: body.nextRunTime ? new Date(body.nextRunTime) : existing.nextRunTime,
    updatedAt: new Date(),
  }).where(eq(followUpPlans.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'follow_up_plan_updated',
    resourceType: 'follow_up_plan',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

const updateStatusSchema = z.object({
  status: z.enum(['active', 'paused', 'cancelled']),
});

router.patch('/:id/status', requireRole('admin', 'staff'), validateBody(updateStatusSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const { status } = ctx.request.body as z.infer<typeof updateStatusSchema>;

  const existing = await db.select().from(followUpPlans).where(eq(followUpPlans.id, id)).get();
  if (!existing) {
    throw createError.notFound('跟进计划不存在');
  }

  const updated = await db.update(followUpPlans).set({
    status,
    updatedAt: new Date(),
  }).where(eq(followUpPlans.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: `follow_up_plan_${status}`,
    resourceType: 'follow_up_plan',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

export default router;
