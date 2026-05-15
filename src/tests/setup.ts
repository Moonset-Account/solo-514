import Koa from "koa";
import bodyParser from "koa-bodyparser";
import { router } from "../routes";
import { errorHandler } from "../middleware/errorHandler";
import { idempotencyMiddleware } from "../middleware/idempotency";

export function createTestApp() {
  const app = new Koa();
  
  app.use(async (ctx, next) => {
    ctx.set("Access-Control-Allow-Origin", "*");
    ctx.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    ctx.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-idempotency-key");
    if (ctx.method === "OPTIONS") {
      ctx.status = 200;
      return;
    }
    await next();
  });
  
  app.use(bodyParser());
  app.use(errorHandler);
  app.use(idempotencyMiddleware);
  app.use(router.routes()).use(router.allowedMethods());
  
  return app;
}
