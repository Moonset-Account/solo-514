import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { timeWindows, auditLogs } from '../db/schema';
import { eq, and, desc, count } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/time-windows' });

const createTimeWindowSchema = z.object({
  name: z.string().min(1, '名称不能为空'),
  dayOfWeek: z.number().int().min(0).max(6, '星期值应为 0-6'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:MM'),
  maxVisitors: z.number().int().min(1).default(10),
  isActive: z.boolean().default(true),
});

const updateTimeWindowSchema = createTimeWindowSchema.partial();

const queryTimeWindowsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(50),
  dayOfWeek: z.coerce.number().optional(),
  isActive: z.coerce.boolean().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryTimeWindowsSchema), async (ctx: AuthContext) => {
  const { page, pageSize, dayOfWeek, isActive } = ctx.query as unknown as z.infer<typeof queryTimeWindowsSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (dayOfWeek !== undefined) whereConditions.push(eq(timeWindows.dayOfWeek, dayOfWeek));
  if (isActive !== undefined) whereConditions.push(eq(timeWindows.isActive, isActive));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(timeWindows).where(and(...whereConditions)).get(),
    db.select().from(timeWindows).where(and(...whereConditions)).orderBy(desc(timeWindows.createdAt)).limit(pageSize).offset(offset).all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const timeWindow = await db.select().from(timeWindows).where(eq(timeWindows.id, ctx.params.id)).get();

  if (!timeWindow) {
    throw createError.notFound('时间窗不存在');
  }

  sendSuccess(ctx, timeWindow);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createTimeWindowSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createTimeWindowSchema>;
  const id = uuidv4();

  const newTimeWindow = await db.insert(timeWindows).values({
    id,
    ...body,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'time_window_created',
    resourceType: 'time_window',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newTimeWindow),
  });

  sendSuccess(ctx, newTimeWindow, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateTimeWindowSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateTimeWindowSchema>;

  const existing = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();
  if (!existing) {
    throw createError.notFound('时间窗不存在');
  }

  const updated = await db.update(timeWindows).set({
    ...body,
    updatedAt: new Date(),
  }).where(eq(timeWindows.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'time_window_updated',
    resourceType: 'time_window',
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

  const existing = await db.select().from(timeWindows).where(eq(timeWindows.id, id)).get();
  if (!existing) {
    throw createError.notFound('时间窗不存在');
  }

  await db.delete(timeWindows).where(eq(timeWindows.id, id));

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'time_window_deleted',
    resourceType: 'time_window',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
  });

  sendSuccess(ctx, { message: '删除成功' });
});

export default router;
