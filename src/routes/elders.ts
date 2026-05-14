import Router from 'koa-router';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db';
import { elders, familyMembers, auditLogs } from '../db/schema';
import { eq, and, like, desc, count, isNull } from 'drizzle-orm';
import { authenticate, requireRole, AuthContext } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/elders' });

const createElderSchema = z.object({
  name: z.string().min(1, '姓名不能为空'),
  gender: z.enum(['male', 'female', 'other']),
  birthDate: z.coerce.date().optional(),
  idCard: z.string().optional(),
  roomNumber: z.string().optional(),
  bedNumber: z.string().optional(),
  healthStatus: z.string().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
  notes: z.string().optional(),
});

const updateElderSchema = createElderSchema.partial();

const queryEldersSchema = z.object({
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(20),
  name: z.string().optional(),
  status: z.enum(['active', 'discharged', 'deceased']).optional(),
  roomNumber: z.string().optional(),
});

router.use(authenticate);

router.get('/', validateQuery(queryEldersSchema), async (ctx: AuthContext) => {
  const { page, pageSize, name, status, roomNumber } = ctx.query as unknown as z.infer<typeof queryEldersSchema>;
  const offset = (page - 1) * pageSize;
  
  const whereConditions = [];
  if (name) whereConditions.push(like(elders.name, `%${name}%`));
  if (status) whereConditions.push(eq(elders.status, status));
  if (roomNumber) whereConditions.push(like(elders.roomNumber, `%${roomNumber}%`));
  
  const [total, data] = await Promise.all([
    db.select({ count: count() }).from(elders).where(and(...whereConditions)).get(),
    db.select().from(elders).where(and(...whereConditions)).orderBy(desc(elders.createdAt)).limit(pageSize).offset(offset).all(),
  ]);

  const totalPages = Math.ceil((total?.count || 0) / pageSize);

  sendSuccess(ctx, data, { page, pageSize, total: total?.count || 0, totalPages });
});

router.get('/:id', async (ctx: AuthContext) => {
  const elder = await db.select().from(elders).where(eq(elders.id, ctx.params.id)).get();
  
  if (!elder) {
    throw createError.notFound('老人不存在');
  }

  sendSuccess(ctx, elder);
});

router.post('/', requireRole('admin', 'staff'), validateBody(createElderSchema), async (ctx: AuthContext) => {
  const body = ctx.request.body as z.infer<typeof createElderSchema>;
  const id = uuidv4();

  const newElder = await db.insert(elders).values({
    id,
    ...body,
    birthDate: body.birthDate ? new Date(body.birthDate) : undefined,
    status: 'active',
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'elder_created',
    resourceType: 'elder',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newElder),
  });

  sendSuccess(ctx, newElder, undefined, 201);
});

router.put('/:id', requireRole('admin', 'staff'), validateBody(updateElderSchema), async (ctx: AuthContext) => {
  const id = ctx.params.id;
  const body = ctx.request.body as z.infer<typeof updateElderSchema>;

  const existing = await db.select().from(elders).where(eq(elders.id, id)).get();
  if (!existing) {
    throw createError.notFound('老人不存在');
  }

  const updated = await db.update(elders).set({
    ...body,
    birthDate: body.birthDate ? new Date(body.birthDate) : existing.birthDate,
    updatedAt: new Date(),
  }).where(eq(elders.id, id)).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'elder_updated',
    resourceType: 'elder',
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

  const existing = await db.select().from(elders).where(eq(elders.id, id)).get();
  if (!existing) {
    throw createError.notFound('老人不存在');
  }

  await db.update(elders).set({
    status: 'discharged',
    updatedAt: new Date(),
  }).where(eq(elders.id, id));

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'elder_discharged',
    resourceType: 'elder',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    oldValue: JSON.stringify(existing),
  });

  sendSuccess(ctx, { message: '已标记为出院' });
});

const createFamilyMemberSchema = z.object({
  name: z.string().min(1, '姓名不能为空'),
  relation: z.string().min(1, '关系不能为空'),
  phone: z.string().min(1, '电话不能为空'),
  email: z.string().email().optional(),
  isPrimaryContact: z.boolean().default(false),
  notificationPreference: z.enum(['sms', 'email', 'both']).default('sms'),
});

router.get('/:elderId/family-members', async (ctx: AuthContext) => {
  const elderId = ctx.params.elderId;
  const family = await db.select().from(familyMembers).where(eq(familyMembers.elderId, elderId)).all();
  sendSuccess(ctx, family);
});

router.post('/:elderId/family-members', requireRole('admin', 'staff'), validateBody(createFamilyMemberSchema), async (ctx: AuthContext) => {
  const elderId = ctx.params.elderId;
  const body = ctx.request.body as z.infer<typeof createFamilyMemberSchema>;

  const elder = await db.select().from(elders).where(eq(elders.id, elderId)).get();
  if (!elder) {
    throw createError.notFound('老人不存在');
  }

  const id = uuidv4();
  const newMember = await db.insert(familyMembers).values({
    id,
    elderId,
    ...body,
  }).returning().get();

  await db.insert(auditLogs).values({
    id: uuidv4(),
    action: 'family_member_created',
    resourceType: 'family_member',
    resourceId: id,
    userId: ctx.state.user.userId,
    ipAddress: ctx.ip,
    newValue: JSON.stringify(newMember),
  });

  sendSuccess(ctx, newMember, undefined, 201);
});

export default router;
