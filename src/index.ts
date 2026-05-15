import { OpenAPIHono } from '@hono/zod-openapi';
import { swaggerUI } from '@hono/swagger-ui';
import { z } from 'zod';
import { serve } from '@hono/node-server';
import { ApplicationService } from './services/application.service.js';
import { ScreeningService } from './services/screening.service.js';
import { successResponse, errorResponse } from './utils/response.js';
import { ErrorCode } from './types/index.js';
import { authMiddleware, getCurrentUser } from './middleware/auth.js';

const app = new OpenAPIHono();

app.get('/health', (c) => {
  return c.json(successResponse({ status: 'ok', timestamp: new Date().toISOString() }));
});

app.use('/api/*', authMiddleware);

const CreateApplicationSchema = z.object({
  deviceName: z.string().min(1, '器械名称不能为空'),
  deviceType: z.string().min(1, '器械类型不能为空'),
  applicant: z.string().min(1, '申请人不能为空'),
  sourceChannel: z.string().min(1, '来源渠道不能为空'),
  idempotencyKey: z.string().optional(),
});

app.post('/api/applications', async (c) => {
  try {
    const body = await c.req.json();
    const user = getCurrentUser(c);

    const result = await ApplicationService.create({
      ...body,
      createdBy: user.id,
      userName: user.name,
    });

    return c.json(successResponse(result));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '创建申请失败', error), 500);
  }
});

app.get('/api/applications', async (c) => {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1');
    const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize || '10')));

    const result = await ApplicationService.list({
      page,
      pageSize,
      status: query.status as any,
      riskLevel: query.riskLevel,
      applicant: query.applicant,
      keyword: query.keyword,
    });

    return c.json(successResponse(result));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

app.post('/api/applications/submit', async (c) => {
  try {
    const body = await c.req.json();
    const user = getCurrentUser(c);

    const application = await ApplicationService.submit(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse(application));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '提交失败', error), 500);
  }
});

app.post('/api/screening/evaluate', async (c) => {
  try {
    const body = await c.req.json();
    const user = getCurrentUser(c);

    const result = await ScreeningService.evaluateApplication(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '初筛失败', error), 500);
  }
});

app.get('/api/screening/rules', async (c) => {
  try {
    const rules = await ScreeningService.listRules();
    return c.json(successResponse(rules));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询规则失败', error), 500);
  }
});

app.doc('/openapi.json', {
  openapi: '3.0.0',
  info: {
    title: '医疗器械注册资料审查与补件流转 API',
    version: '1.0.0',
    description: '提供医疗器械注册资料的提交、初筛、审核、流转等功能',
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: '本地开发服务器',
    },
  ],
});

app.get('/docs', swaggerUI({ url: '/openapi.json' }));

const port = 3000;
console.log(`🚀 服务器启动中... 端口: ${port}`);
console.log(`📊 健康检查: http://localhost:${port}/health`);
console.log(`📚 API 文档: http://localhost:${port}/docs`);

serve({
  fetch: app.fetch,
  port,
});
