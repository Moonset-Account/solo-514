import Koa from 'koa';
import cors from '@koa/cors';
import bodyParser from 'koa-bodyparser';
import Router from 'koa-router';
import { errorHandler } from './middleware/errorHandler';
import eldersRouter from './routes/elders';
import appointmentsRouter from './routes/appointments';
import timeWindowsRouter from './routes/timeWindows';
import followUpPlansRouter from './routes/followUpPlans';
import notificationTemplatesRouter from './routes/notificationTemplates';
import notificationsRouter from './routes/notifications';
import receiptsRouter from './routes/receipts';
import retryQueueRouter from './routes/retryQueue';
import silenceRulesRouter from './routes/silenceRules';
import auditLogsRouter from './routes/auditLogs';
import frequencyPoliciesRouter from './routes/frequencyPolicies';
import statisticsRouter from './routes/statistics';
import authRouter from './routes/auth';
import { setupSwagger } from './swagger';

const app = new Koa();
const router = new Router();

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser());
app.use(errorHandler);

router.get('/health', async (ctx) => {
  ctx.body = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  };
});

app.use(router.routes()).use(router.allowedMethods());
app.use(authRouter.routes()).use(authRouter.allowedMethods());
app.use(eldersRouter.routes()).use(eldersRouter.allowedMethods());
app.use(appointmentsRouter.routes()).use(appointmentsRouter.allowedMethods());
app.use(timeWindowsRouter.routes()).use(timeWindowsRouter.allowedMethods());
app.use(followUpPlansRouter.routes()).use(followUpPlansRouter.allowedMethods());
app.use(notificationTemplatesRouter.routes()).use(notificationTemplatesRouter.allowedMethods());
app.use(notificationsRouter.routes()).use(notificationsRouter.allowedMethods());
app.use(receiptsRouter.routes()).use(receiptsRouter.allowedMethods());
app.use(retryQueueRouter.routes()).use(retryQueueRouter.allowedMethods());
app.use(silenceRulesRouter.routes()).use(silenceRulesRouter.allowedMethods());
app.use(auditLogsRouter.routes()).use(auditLogsRouter.allowedMethods());
app.use(frequencyPoliciesRouter.routes()).use(frequencyPoliciesRouter.allowedMethods());
app.use(statisticsRouter.routes()).use(statisticsRouter.allowedMethods());

setupSwagger(app);

app.listen(PORT, () => {
  console.log(`🚀 养老机构探视预约提醒服务已启动`);
  console.log(`📍 服务地址: http://localhost:${PORT}`);
  console.log(`📚 API文档: http://localhost:${PORT}/swagger`);
  console.log(`💊 健康检查: http://localhost:${PORT}/health`);
});

export default app;
