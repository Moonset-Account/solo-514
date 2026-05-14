import { Context, Next } from 'koa';
import { db } from '../db';
import { notificationLogs } from '../db/schema';
import { eq } from 'drizzle-orm';
import { createError } from '../utils/errors';

export async function idempotencyCheck(ctx: Context, next: Next) {
  const idempotencyKey = ctx.headers['x-idempotency-key'] as string;
  
  if (!idempotencyKey) {
    await next();
    return;
  }

  const existing = await db.select().from(notificationLogs).where(
    eq(notificationLogs.idempotencyKey, idempotencyKey)
  ).get();

  if (existing) {
    ctx.set('X-Idempotent-Replay', 'true');
    ctx.status = 200;
    ctx.body = {
      success: true,
      data: {
        id: existing.id,
        status: existing.status,
        idempotencyKey: existing.idempotencyKey,
      },
      idempotent: true,
    };
    return;
  }

  ctx.state.idempotencyKey = idempotencyKey;
  await next();
}
