import Koa from "koa";
import bodyParser from "koa-bodyparser";
import { errorHandler } from "./middleware/errorHandler";
import { idempotencyMiddleware } from "./middleware/idempotency";
import { router } from "./routes";

const app = new Koa();
const PORT = process.env.PORT || 3000;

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

app.use(async (ctx, next) => {
  if (ctx.path === "/" && ctx.method === "GET") {
    ctx.body = {
      name: "政务补贴申请材料初审与复核 API 服务",
      version: "1.0.0",
      docs: "/docs",
      openapi: "/openapi.json",
      endpoints: {
        auth: "/api/auth",
        applications: "/api/applications",
        screening: "/api/screening",
        review: "/api/review",
        statistics: "/api/statistics",
      },
      testAccounts: {
        admin: "admin / admin123",
        reviewer: "reviewer1 / reviewer123",
        applicant: "applicant1 / applicant123",
      },
    };
    return;
  }
  if (ctx.path === "/openapi.json" && ctx.method === "GET") {
    const { generateOpenAPIDocument } = await import("./openapi");
    ctx.body = generateOpenAPIDocument();
    return;
  }
  if (ctx.path === "/docs" && ctx.method === "GET") {
    const { getSwaggerUI } = await import("./controllers/docsController");
    await getSwaggerUI(ctx);
    return;
  }
  await next();
});

app.use(router.routes()).use(router.allowedMethods());

app.listen(PORT, () => {
  console.log(`🚀 政务补贴 API 服务已启动: http://localhost:${PORT}`);
});

export { app };
