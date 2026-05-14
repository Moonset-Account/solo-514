import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { DateTime } from 'luxon';
import { db } from '../db';
import { visitAppointments, elders, familyMembers, auditLogs, notificationTemplates, notificationLogs } from '../db/schema';
import { eq, and, gte, lte, desc, count } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/appointments' });

const createAppointmentSchema = z.object({
  elderId: z.string().min(1, '老人ID不能为空'),
  familyMemberId: z.string().min(1, '家属ID不能为空'),
  plannedDate: z.coerce.date(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, '时间格式应为 HH:MM'),
  visitorCount: z.number().int().min(1).default(1),
  visitType: z.enum(['in_person', 'video']).default('in_person'),
  notes: z.string().optional(),
});

const updateAppointmentSchema = createAppointmentSchema.partial();

const queryAppointmentsSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  elderId: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show']).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryAppointmentsSchema), async (ctx: AuthContext) => {
  const { page, pageSize, elderId, status, startDate, endDate } = ctx.query as unknown as z.infer<typeof queryAppointmentsSchema>;
  const offset = (page - 1) * pageSize;

  const whereConditions = [];
  if (elderId) whereConditions.push(eq(visitAppointments.elderId, elderId));
  if (status) whereConditions.push(eq(visitAppointments.status, status));
  if (startDate) whereConditions.push(gte(visitAppointments.plannedDate, new Date(startDate)));
  if (endDate) whereConditions.push(lte(visitAppointments.plannedDate, new Date(endDate)));

  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(visitAppointments).where(and(...whereConditions)).get(),
    db.select({
      appointment: visitAppointments,
      elder: elders,
      familyMember: familyMembers,
    }).from(visitAppointments)
      .leftJoin(elders, eq(visitAppointments.elderId, elders.id))
      .leftJoin(familyMembers, eq(visitAppointments.familyMemberId, familyMembers.id))
      .where(and(...whereConditions))
      .orderBy(desc(visitAppointments.plannedDate))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const appointment = await db.select({
    appointment: visitAppointments,
    elder: elders,
    familyMember: familyMembers,
  }).from(visitAppointments)
    .leftJoin(elders, eq(visitAppointments.elderId, elders.id))
    .leftJoin(familyMembers, eq(visitAppointments.familyMemberId, familyMembers.id))
    .where(eq(visitAppointments.id, ctx.params.id))
    .get();

  if (!appointment) {
    throw createError.notFound('预约不存在');
  }

  sendSuccess(ctx, appointment);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createAppointmentSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createAppointmentSchema>;
  const id = uuidv4();

  const [elder, familyMember] = await Promise.all([
    db.select().from(elders).where(eq(elders.id, body.elderId)).get(),
    db.select().from(familyMembers).where(eq(familyMembers.id, body.familyMemberId)).get(),
  ]);

  if (!elder) throw createError.notFound('老人不存在');
  if (!familyMember) throw createError.notFound('家属不存在');

  const newAppointment = await db.insert(visitAppointments).values({
    id,
    ...body,
    plannedDate: new Date(body.plannedDate),
    status: 'pending',
    createdBy: ctx.state.user.userId,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'appointment_created',
    resourceType: 'appointment',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newAppointment),
  });

  sendSuccess(ctx, newAppointment, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateAppointmentSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateAppointmentSchema>;

  const existing = await db.select().from(visitAppointments).where(eq(visitAppointments.id, id)).get();
  if (!existing) {
    throw createError.notFound('预约不存在');
  }

  const updated = await db.update(visitAppointments).set({
    ...body,
    plannedDate: body.plannedDate ? new Date(body.plannedDate) : existing.plannedDate,
    updatedAt: new Date(),
  }).where(eq(visitAppointments.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'appointment_updated',
    resourceType: 'appointment',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

const updateStatusSchema = z.object({
  status: z.enum(['confirmed', 'cancelled', 'completed', 'no_show']),
});

router.patch('/:id/status', requireRole('admin', 'staff', 'nurse'), validateBody(updateStatusSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const { status } = ctx.request.body as z.infer<typeof updateStatusSchema>;

  const existing = await db.select().from(visitAppointments).where(eq(visitAppointments.id, id)).get();
  if (!existing) {
    throw createError.notFound('预约不存在');
  }

  const updateData: Partial<typeof visitAppointments.$inferSelect> = {
    status,
    updatedAt: new Date(),
  };

  if (status === 'completed') {
    updateData.checkOutTime = new Date();
  }

  const updated = await db.update(visitAppointments).set(updateData).where(eq(visitAppointments.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: `appointment_${status}`,
    resourceType: 'appointment',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
    newValue: JSON.stringify(updated),
  });

  sendSuccess(ctx, updated);
});

router.post('/:id/check-in', requireRole('admin', 'staff', 'nurse'), async (ctx: AuthContext) => {
  const id = ctx.params.id;

  const existing = await db.select().from(visitAppointments).where(eq(visitAppointments.id, id)).get();
  if (!existing) {
    throw createError.notFound('预约不存在');
  }

  const updated = await db.update(visitAppointments).set({
    status: 'confirmed',
    checkInTime: new Date(),
    updatedAt: new Date(),
  }).where(eq(visitAppointments.id, id)).returning().get();

  sendSuccess(ctx, updated);
});

export default router;
