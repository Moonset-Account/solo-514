import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { swaggerUI } from '@hono/swagger-ui';
import { OpenAPIHono, createRoute, z } from '@hono/zod-openapi';

import authRoutes from './routes/auth';
import studentsRoutes from './routes/students';
import followupRoutes from './routes/followup';
import timeWindowsRoutes from './routes/timewindows';
import templatesRoutes from './routes/templates';
import messagesRoutes from './routes/messages';
import receiptsRoutes from './routes/receipts';
import silentRulesRoutes from './routes/silent';
import policiesRoutes from './routes/policies';
import auditRoutes from './routes/audit';
import statisticsRoutes from './routes/statistics';

import { AppError, createErrorResponse, ErrorCodes } from './utils/errors';

const app = new OpenAPIHono();

app.use('*', logger());
app.use('*', cors());
app.use('*', prettyJSON());

app.doc('/openapi.json', {
  openapi: '3.0.0',
  info: {
    title: '教培机构续费催缴与消息节奏控制 API',
    version: '1.0.0',
    description: '提供学员管理、跟进计划、消息发送、回执处理、频控策略、静默规则等功能',
  },
  servers: [{ url: 'http://localhost:3000' }],
});

app.get('/docs', swaggerUI({ url: '/openapi.json' }));

app.route('/api/auth', authRoutes);
app.route('/api/students', studentsRoutes);
app.route('/api/followup', followupRoutes);
app.route('/api/time-windows', timeWindowsRoutes);
app.route('/api/templates', templatesRoutes);
app.route('/api/messages', messagesRoutes);
app.route('/api/receipts', receiptsRoutes);
app.route('/api/silent-rules', silentRulesRoutes);
app.route('/api/policies', policiesRoutes);
app.route('/api/audit-logs', auditRoutes);
app.route('/api/statistics', statisticsRoutes);

app.get('/api/health', async (c) => {
  return c.json({
    code: ErrorCodes.SUCCESS,
    message: 'API is running',
    data: {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

app.notFound((c) => {
  return c.json({
    code: ErrorCodes.NOT_FOUND,
    message: 'Not Found',
    details: { path: c.req.path },
  }, 404);
});

app.onError((err, c) => {
  console.error('Error:', err);
  const errorResponse = createErrorResponse(err);
  const statusCode = err instanceof AppError ? (err.statusCode || 400) : 500;
  return c.json(errorResponse as any, statusCode as any);
});

const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

if (require.main === module || import.meta.url === `file://${process.argv[1]}`) {
  serve({
    fetch: app.fetch,
    port,
  });

  console.log(`🚀 Server is running on http://localhost:${port}`);
  console.log(`📚 Swagger UI: http://localhost:${port}/docs`);
  console.log(`🔍 OpenAPI: http://localhost:${port}/openapi.json`);
}

export default app;
