import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import Handlebars from 'handlebars';
import { DateTime } from 'luxon';
import { db } from '../db';
import { notificationLogs, notificationTemplates, familyMembers, elders, retryQueue, silenceRules, frequencyPolicies, auditLogs } from '../db/schema';
import { eq, and, desc, count, gte, lte, or, inArray } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/notifications' });

const sendNotificationSchema = z.object({
  templateId: z.string().min(1, '模板ID不能为空'),
  appointmentId: z.string().optional(),
  elderId: z.string().optional(),
  familyMemberId: z.string().optional(),
  recipient: z.string().min(1, '接收人不能为空'),
  channel: z.enum(['sms', 'email', 'push']),
  variables: z.record(z.string(), z.any()).optional(),
  scheduledAt: z.coerce.date().optional(),
  maxRetries: z.number().int().min(0).default(3),
});

const batchSendSchema = z.object({
  notifications: z.array(sendNotificationSchema).min(1, '批量发送至少需要一条数据'),
});

const queryNotificationsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  status: z.enum(['pending', 'sending', 'sent', 'delivered', 'failed', 'cancelled', 'revoked']).optional(),
  channel: z.enum(['sms', 'email', 'push']).optional(),
  elderId: z.string().optional(),
  familyMemberId: z.string().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

const revokeSchema = z.object({
  reason: z.string().optional(),
});

async function checkFrequencyLimit(channel: string, recipient: string): Promise<boolean> {
  const policies = await db.select().from(frequencyPolicies).where(and(
    eq(frequencyPolicies.isActive, true),
    or(eq(frequencyPolicies.channel, channel as any), eq(frequencyPolicies.channel, 'all' as any))
  )).all();

  if (policies.length === 0) return true;

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  for (const policy of policies) {
    const { maxPerHour, maxPerDay, maxPerWeek } = policy;

    if (maxPerHour !== undefined && maxPerHour !== null) {
      const countResult = await db.select({ count: count() }).from(notificationLogs).where(and(
        eq(notificationLogs.recipient, recipient),
        eq(notificationLogs.channel, channel as any),
        gte(notificationLogs.createdAt, oneHourAgo),
        or(eq(notificationLogs.status, 'sent'), eq(notificationLogs.status, 'delivered'))
      )).get();

      if ((countResult?.count || 0) >= maxPerHour) return false;
    }

    if (maxPerDay !== undefined && maxPerDay !== null) {
      const countResult = await db.select({ count: count() }).from(notificationLogs).where(and(
        eq(notificationLogs.recipient, recipient),
        eq(notificationLogs.channel, channel as any),
        gte(notificationLogs.createdAt, oneDayAgo),
        or(eq(notificationLogs.status, 'sent'), eq(notificationLogs.status, 'delivered'))
      )).get();

      if ((countResult?.count || 0) >= maxPerDay) return false;
    }

    if (maxPerWeek !== undefined && maxPerWeek !== null) {
      const countResult = await db.select({ count: count() }).from(notificationLogs).where(and(
        eq(notificationLogs.recipient, recipient),
        eq(notificationLogs.channel, channel as any),
        gte(notificationLogs.createdAt, oneWeekAgo),
        or(eq(notificationLogs.status, 'sent'), eq(notificationLogs.status, 'delivered'))
      )).get();

      if ((countResult?.count || 0) >= maxPerWeek) return false;
    }
  }

  return true;
}

async function checkSilenceRules(recipient: string, familyMemberId?: string, elderId?: string): Promise<boolean> {
  const now = DateTime.now();
  const currentTime = now.toFormat('HH:mm');
  const dayOfWeek = now.weekday % 7;

  const whereConditions = [eq(silenceRules.isActive, true)];
  if (familyMemberId) whereConditions.push(eq(silenceRules.familyMemberId, familyMemberId));
  if (elderId) whereConditions.push(eq(silenceRules.elderId, elderId));

  const rules = await db.select().from(silenceRules).where(and(...whereConditions)).all();

  for (const rule of rules) {
    const days: number[] = rule.daysOfWeek ? JSON.parse(rule.daysOfWeek as string) : [0, 1, 2, 3, 4, 5, 6];
    if (!days.includes(dayOfWeek)) continue;

    if (currentTime >= rule.startTime && currentTime <= rule.endTime) {
      return false;
    }
  }

  return true;
}

router.use(authenticate);

router.get('/', validateQuery(queryNotificationsSchema), async (ctx: AuthContext) => {
  const { page, pageSize, status, channel, elderId, familyMemberId, startDate, endDate } = ctx.query as unknown as z.infer<typeof queryNotificationsSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (status) whereConditions.push(eq(notificationLogs.status, status));
  if (channel) whereConditions.push(eq(notificationLogs.channel, channel));
  if (elderId) whereConditions.push(eq(notificationLogs.elderId, elderId));
  if (familyMemberId) whereConditions.push(eq(notificationLogs.familyMemberId, familyMemberId));
  if (startDate) whereConditions.push(gte(notificationLogs.createdAt, new Date(startDate)));
  if (endDate) whereConditions.push(lte(notificationLogs.createdAt, new Date(endDate)));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(notificationLogs).where(and(...whereConditions)).get(),
    db.select({
      notification: notificationLogs,
      template: notificationTemplates,
      elder: elders,
      familyMember: familyMembers,
    }).from(notificationLogs)
      .leftJoin(notificationTemplates, eq(notificationLogs.templateId, notificationTemplates.id))
      .leftJoin(elders, eq(notificationLogs.elderId, elders.id))
      .leftJoin(familyMembers, eq(notificationLogs.familyMemberId, familyMembers.id))
      .where(and(...whereConditions))
      .orderBy(desc(notificationLogs.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const notification = await db.select({
    notification: notificationLogs,
    template: notificationTemplates,
    elder: elders,
    familyMember: familyMembers,
  }).from(notificationLogs)
    .leftJoin(notificationTemplates, eq(notificationLogs.templateId, notificationTemplates.id))
    .leftJoin(elders, eq(notificationLogs.elderId, elders.id))
    .leftJoin(familyMembers, eq(notificationLogs.familyMemberId, familyMembers.id))
    .where(eq(notificationLogs.id, ctx.params.id))
    .get();

  if (!notification) {
    throw createError.notFound('通知不存在');
  }

  sendSuccess(ctx, notification);
});

router.post('/send', requireRole('admin', 'staff', 'nurse'), validateBody(sendNotificationSchema), async (ctx: AuthContext) => {
  const idempotencyKey = ctx.headers['x-idempotency-key'] as string;
  const body = ctx.request.body as z.infer<typeof sendNotificationSchema>;

  if (idempotencyKey) {
    const existing = await db.select().from(notificationLogs).where(eq(notificationLogs.idempotencyKey, idempotencyKey)).get();
    if (existing) {
      ctx.set('X-Idempotent-Replay', 'true');
      sendSuccess(ctx, existing);
      return;
    }
  }

  const template = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, body.templateId)).get();
  if (!template) {
    throw createError.templateNotFound();
  }

  const canSend = await checkFrequencyLimit(body.channel, body.recipient);
  if (!canSend) {
    throw createError.frequencyLimit();
  }

  const notSilenced = await checkSilenceRules(body.recipient, body.familyMemberId, body.elderId);
  if (!notSilenced) {
    throw createError.silencePeriod();
  }

  let renderedContent = template.content;
  let renderedSubject = template.subject;
  if (body.variables) {
    try {
      const compiledContent = Handlebars.compile(template.content);
      renderedContent = compiledContent(body.variables);
      if (template.subject) {
        const compiledSubject = Handlebars.compile(template.subject);
        renderedSubject = compiledSubject(body.variables);
      }
    } catch (err) {
      throw createError.badRequest('模板变量渲染失败', { error: (err as Error).message });
    }
  }

  const isScheduled = !!body.scheduledAt;
  const status = isScheduled ? 'pending' : 'sending';

  const id = uuidv4();
  const notification = await db.insert(notificationLogs).values({
    id,
    idempotencyKey,
    templateId: body.templateId,
    appointmentId: body.appointmentId,
    elderId: body.elderId,
    familyMemberId: body.familyMemberId,
    channel: body.channel,
    recipient: body.recipient,
    subject: renderedSubject,
    content: template.content,
    renderedContent,
    status,
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
    retryCount: 0,
    maxRetries: body.maxRetries,
    createdBy: ctx.state.user.userId,
  }).returning().get();

  if (!isScheduled) {
    setTimeout(async () => {
      try {
        await db.update(notificationLogs).set({
          status: 'sent',
          sentAt: new Date(),
          updatedAt: new Date(),
        }).where(eq(notificationLogs.id, id));
      } catch (err) {
        console.error('发送通知失败:', err);
      }
    }, 100);
  }

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'notification_sent',
    resourceType: 'notification',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(notification),
  });

  sendSuccess(ctx, notification, undefined, 201);
});

router.post('/batch-send', requireRole('admin', 'staff', 'nurse'), validateBody(batchSendSchema), async (ctx: AuthContext) => {
  const { notifications } = ctx.request.body as z.infer<typeof batchSendSchema>;
  const results = [];
  const errors = [];

  for (const notification of notifications) {
    try {
      const template = await db.select().from(notificationTemplates).where(eq(notificationTemplates.id, notification.templateId)).get();
      if (!template) {
        errors.push({ recipient: notification.recipient, error: '模板不存在' });
        continue;
      }

      const canSend = await checkFrequencyLimit(notification.channel, notification.recipient);
      if (!canSend) {
        errors.push({ recipient: notification.recipient, error: '发送频率超限' });
        continue;
      }

      const notSilenced = await checkSilenceRules(notification.recipient, notification.familyMemberId, notification.elderId);
      if (!notSilenced) {
        errors.push({ recipient: notification.recipient, error: '静默时段，不允许发送' });
        continue;
      }

      let renderedContent = template.content;
      let renderedSubject = template.subject;
      if (notification.variables) {
        const compiledContent = Handlebars.compile(template.content);
        renderedContent = compiledContent(notification.variables);
        if (template.subject) {
          const compiledSubject = Handlebars.compile(template.subject);
          renderedSubject = compiledSubject(notification.variables);
        }
      }

      const id = uuidv4();
      const isScheduled = !!notification.scheduledAt;
      const status = isScheduled ? 'pending' : 'sending';

      const newNotification = await db.insert(notificationLogs).values({
        id,
        templateId: notification.templateId,
        appointmentId: notification.appointmentId,
        elderId: notification.elderId,
        familyMemberId: notification.familyMemberId,
        channel: notification.channel,
        recipient: notification.recipient,
        subject: renderedSubject,
        content: template.content,
        renderedContent,
        status,
        scheduledAt: notification.scheduledAt ? new Date(notification.scheduledAt) : null,
        retryCount: 0,
        maxRetries: notification.maxRetries,
        createdBy: ctx.state.user.userId,
      }).returning().get();

      results.push(newNotification);
    } catch (err) {
      errors.push({ recipient: notification.recipient, error: (err as Error).message });
    }
  }

  sendSuccess(ctx, {
    successCount: results.length,
    failureCount: errors.length,
    results,
    errors,
  });
});

router.post('/:id/revoke', requireRole('admin', 'staff'), validateBody(revokeSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const { reason } = ctx.request.body as z.infer<typeof revokeSchema>;

  const existing = await db.select().from(notificationLogs).where(eq(notificationLogs.id, id)).get();
  if (!existing) {
    throw createError.notFound('通知不存在');
  }

  if (existing.status === 'sent' || existing.status === 'delivered') {
    throw createError.cannotRevoke('通知已发送，无法撤回');
  }

  if (existing.status === 'revoked' || existing.status === 'cancelled') {
    throw createError.cannotRevoke('通知已撤回或取消');
  }

  const updated = await db.update(notificationLogs).set({
    status: 'revoked',
    updatedAt: new Date(),
  }).where(eq(notificationLogs.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'notification_revoked',
    resourceType: 'notification',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify({ ...updated, revokeReason: reason }),
  });

  sendSuccess(ctx, updated);
});

router.post('/:id/retry', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(notificationLogs).where(eq(notificationLogs.id, id)).get();
  if (!existing) {
    throw createError.notFound('通知不存在');
  }

  if (existing.status !== 'failed') {
    throw createError.badRequest('只有失败状态的通知才能重试');
  }

  const retryCount = existing.retryCount || 0;
  const maxRetries = existing.maxRetries || 3;

  if (retryCount >= maxRetries) {
    throw createError.badRequest('已达到最大重试次数');
  }

  const updated = await db.update(notificationLogs).set({
    status: 'pending',
    retryCount: retryCount + 1,
    updatedAt: new Date(),
  }).where(eq(notificationLogs.id, id)).returning().get();

  const retryId = uuidv4();
  await db.insert(retryQueue).values({
    id: retryId,
    notificationId: id,
    scheduledAt: new Date(),
    retryNumber: retryCount + 1,
    status: 'pending',
  });

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'notification_retried',
    resourceType: 'notification',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

router.post('/:id/resend', requireRole('admin', 'staff'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(notificationLogs).where(eq(notificationLogs.id, id)).get();
  if (!existing) {
    throw createError.notFound('通知不存在');
  }

  const canSend = await checkFrequencyLimit(existing.channel, existing.recipient);
  if (!canSend) {
    throw createError.frequencyLimit();
  }

  const newId = uuidv4();
  const newNotification = await db.insert(notificationLogs).values({
    id: newId,
    templateId: existing.templateId,
    appointmentId: existing.appointmentId,
    elderId: existing.elderId,
    familyMemberId: existing.familyMemberId,
    channel: existing.channel,
    recipient: existing.recipient,
    subject: existing.subject,
    content: existing.content,
    renderedContent: existing.renderedContent,
    status: 'sending',
    retryCount: 0,
    maxRetries: existing.maxRetries,
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'notification_resent',
    resourceType: 'notification',
    resourceId: newId,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newNotification),
  });

  setTimeout(async () => {
    try {
      await db.update(notificationLogs).set({
        status: 'sent',
        sentAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(notificationLogs.id, newId));
    } catch (err) {
      console.error('补发通知失败:', err);
    }
  }, 100);

  sendSuccess(ctx, newNotification, undefined, 201);
});

export default router;
