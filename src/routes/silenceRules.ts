import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { silenceRules, familyMembers, elders, auditLogs } from '../db/schema';
import { eq, and, desc, count } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/silence-rules' });

const createSilenceRuleSchema = z.object({
  name: z.string().min(1, '规则名称不能为空'),
  familyMemberId: z.string().optional(),
  elderId: z.string().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:mm'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:mm'),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  isActive: z.boolean().default(true),
});

const updateSilenceRuleSchema = createSilenceRuleSchema.partial();

const querySilenceRulesSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  familyMemberId: z.string().optional(),
  elderId: z.string().optional(),
  isActive: z.coerce.boolean().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(querySilenceRulesSchema), async (ctx: AuthContext) => {
  const { page, pageSize, familyMemberId, elderId, isActive } = ctx.query as unknown as z.infer<typeof querySilenceRulesSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (familyMemberId) whereConditions.push(eq(silenceRules.familyMemberId, familyMemberId));
  if (elderId) whereConditions.push(eq(silenceRules.elderId, elderId));
  if (isActive !== undefined) whereConditions.push(eq(silenceRules.isActive, isActive));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(silenceRules).where(and(...whereConditions)).get(),
    db.select({
      rule: silenceRules,
      familyMember: familyMembers,
      elder: elders,
    }).from(silenceRules)
      .leftJoin(familyMembers, eq(silenceRules.familyMemberId, familyMembers.id))
      .leftJoin(elders, eq(silenceRules.elderId, elders.id))
      .where(and(...whereConditions))
      .orderBy(desc(silenceRules.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const rule = await db.select({
    rule: silenceRules,
    familyMember: familyMembers,
    elder: elders,
  }).from(silenceRules)
    .leftJoin(familyMembers, eq(silenceRules.familyMemberId, familyMembers.id))
    .leftJoin(elders, eq(silenceRules.elderId, elders.id))
    .where(eq(silenceRules.id, ctx.params.id))
    .get();

  if (!rule) {
    throw createError.notFound('静默规则不存在');
  }

  sendSuccess(ctx, rule);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createSilenceRuleSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createSilenceRuleSchema>;
  const id = uuidv4();

  const newRule = await db.insert(silenceRules).values({
    id,
    ...body,
    daysOfWeek: JSON.stringify(body.daysOfWeek),
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'silence_rule_created',
    resourceType: 'silence_rule',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newRule),
  });

  sendSuccess(ctx, newRule, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateSilenceRuleSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateSilenceRuleSchema>;

  const existing = await db.select().from(silenceRules).where(eq(silenceRules.id, id)).get();
  if (!existing) {
    throw createError.notFound('静默规则不存在');
  }

  const updateData: any = { ...body };
  if (body.daysOfWeek) {
    updateData.daysOfWeek = JSON.stringify(body.daysOfWeek);
  }

  const updated = await db.update(silenceRules).set(updateData).where(eq(silenceRules.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'silence_rule_updated',
    resourceType: 'silence_rule',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

router.delete('/:id', requireRole('admin'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(silenceRules).where(eq(silenceRules.id, id)).get();
  if (!existing) {
    throw createError.notFound('静默规则不存在');
  }

  await db.delete(silenceRules).where(eq(silenceRules.id, id));

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'silence_rule_deleted',
    resourceType: 'silence_rule',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
  });

  sendSuccess(ctx, { message: '删除成功' });
});

export default router;
