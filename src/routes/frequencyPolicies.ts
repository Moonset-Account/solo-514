import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { frequencyPolicies, auditLogs } from '../db/schema';
import { eq, and, desc, count } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/frequency-policies' });

const createFrequencyPolicySchema = z.object({
  name: z.string().min(1, '策略名称不能为空'),
  channel: z.enum(['sms', 'email', 'push', 'all']),
  maxPerHour: z.number().int().min(0).optional(),
  maxPerDay: z.number().int().min(0).default(10),
  maxPerWeek: z.number().int().min(0).optional(),
  isActive: z.boolean().default(true),
});

const updateFrequencyPolicySchema = createFrequencyPolicySchema.partial();

const queryFrequencyPoliciesSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  channel: z.enum(['sms', 'email', 'push', 'all']).optional(),
  isActive: z.coerce.boolean().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryFrequencyPoliciesSchema), async (ctx: AuthContext) => {
  const { page, pageSize, channel, isActive } = ctx.query as unknown as z.infer<typeof queryFrequencyPoliciesSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (channel) whereConditions.push(eq(frequencyPolicies.channel, channel));
  if (isActive !== undefined) whereConditions.push(eq(frequencyPolicies.isActive, isActive));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(frequencyPolicies).where(and(...whereConditions)).get(),
    db.select().from(frequencyPolicies).where(and(...whereConditions)).orderBy(desc(frequencyPolicies.createdAt)).limit(pageSize).offset(offset).all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const policy = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, ctx.params.id)).get();

  if (!policy) {
    throw createError.notFound('频控策略不存在');
  }

  sendSuccess(ctx, policy);
});

router.post('/', requireRole('admin'), validateBody(createFrequencyPolicySchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createFrequencyPolicySchema>;
  const id = uuidv4();

  const newPolicy = await db.insert(frequencyPolicies).values({
    id,
    ...body,
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'frequency_policy_created',
    resourceType: 'frequency_policy',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newPolicy),
  });

  sendSuccess(ctx, newPolicy, undefined, 201);
});

router.put('/:id', requireRole('admin'), validateBody(updateFrequencyPolicySchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateFrequencyPolicySchema>;

  const existing = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();
  if (!existing) {
    throw createError.notFound('频控策略不存在');
  }

  const updated = await db.update(frequencyPolicies).set(body).where(eq(frequencyPolicies.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'frequency_policy_updated',
    resourceType: 'frequency_policy',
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

  const existing = await db.select().from(frequencyPolicies).where(eq(frequencyPolicies.id, id)).get();
  if (!existing) {
    throw createError.notFound('频控策略不存在');
  }

  await db.delete(frequencyPolicies).where(eq(frequencyPolicies.id, id));

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'frequency_policy_deleted',
    resourceType: 'frequency_policy',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
  });

  sendSuccess(ctx, { message: '删除成功' });
});

export default router;
