import Router from 'koa-router';
import { z } from 'zod';
import { db } from '../db';
import { auditLogs, users } from '../db/schema';
import { eq, and, desc, count, gte, lte } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/audit-logs' });

const queryAuditLogsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  userId: z.string().optional(),
  action: z.string().optional(),
  resourceType: z.string().optional(),
  resourceId: z.string().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

router.use(authenticate);

router.get('/', requireRole('admin', 'staff'), validateQuery(queryAuditLogsSchema), async (ctx: AuthContext) => {
  const { page, pageSize, userId, action, resourceType, resourceId, startDate, endDate } = ctx.query as unknown as z.infer<typeof queryAuditLogsSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (userId) whereConditions.push(eq(auditLogs.userId, userId));
  if (action) whereConditions.push(eq(auditLogs.action, action));
  if (resourceType) whereConditions.push(eq(auditLogs.resourceType, resourceType));
  if (resourceId) whereConditions.push(eq(auditLogs.resourceId, resourceId));
  if (startDate) whereConditions.push(gte(auditLogs.createdAt, new Date(startDate)));
  if (endDate) whereConditions.push(lte(auditLogs.createdAt, new Date(endDate)));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(auditLogs).where(and(...whereConditions)).get(),
    db.select({
      log: auditLogs,
      user: users,
    }).from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(and(...whereConditions))
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const log = await db.select({
    log: auditLogs,
    user: users,
  }).from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .where(eq(auditLogs.id, ctx.params.id))
    .get();

  if (!log) {
    throw createError.notFound('审计日志不存在');
  }

  sendSuccess(ctx, log);
});

router.get('/actions', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const actions = await db.select({ action: auditLogs.action }).from(auditLogs).groupBy(auditLogs.action).all();
  sendSuccess(ctx, actions.map(a => a.action));
});

export default router;
