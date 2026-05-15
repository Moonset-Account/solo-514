import { Context, Next } from "koa";
import { AppError, ErrorCodes } from "../utils/errorCodes";

const idempotencyStore = new Map<string, { body: any; timestamp: number }>();

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of idempotencyStore.entries()) {
    if (now - value.timestamp > 3600000) {
      idempotencyStore.delete(key);
    }
  }
}, 60000);

export const idempotencyMiddleware = async (ctx: Context, next: Next) => {
  const idempotencyKey = ctx.headers["x-idempotency-key"] as string;
  if (!idempotencyKey) {
    await next();
    return;
  }

  const cached = idempotencyStore.get(idempotencyKey);
  if (cached) {
    ctx.body = cached.body;
    return;
  }

  await next();

  if (ctx.status < 400) {
    idempotencyStore.set(idempotencyKey, {
      body: ctx.body,
      timestamp: Date.now(),
    });
  }
};
