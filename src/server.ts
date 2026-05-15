import fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import authMiddleware from './lib/auth';
import { requireRoles } from './lib/auth';
import schemas from './types/schemas';

import authRoutes from './routes/auth';
import candidateRoutes from './routes/candidates';
import channelRoutes from './routes/channels';
import applicationRoutes from './routes/applications';
import screeningRoutes from './routes/screening';
import reviewRoutes from './routes/review';
import auditRoutes from './routes/audit';

const server = fastify({
  logger: {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  },
});

server.register(fastifyCors, {
  origin: true,
  credentials: true,
});

Object.keys(schemas).forEach((key) => {
  server.addSchema({ $id: key, ...(schemas as any)[key] });
});

server.register(fastifySwagger, {
  openapi: {
    info: {
      title: '人力外包候选人背景调查复核 API',
      description: '完整的背景调查复核系统API文档',
      version: '1.0.0',
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: '开发环境',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    tags: [
      { name: '认证', description: '用户登录认证相关接口' },
      { name: '候选人管理', description: '候选人信息管理接口' },
      { name: '来源渠道', description: '来源渠道管理接口' },
      { name: '申请管理', description: '背景调查申请管理接口' },
      { name: '规则筛查', description: '自动规则筛查引擎接口' },
      { name: '复核流程', description: '人工复核流程接口' },
      { name: '审计日志', description: '操作审计日志接口' },
      { name: '统计报表', description: '数据统计和报表接口' },
    ],
  },
});

server.register(fastifySwaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: false,
  },
  staticCSP: true,
  transformSpecificationClone: true,
});

server.decorate('authenticate', authMiddleware);
server.decorate('requireRoles', requireRoles);

server.register(authRoutes, { prefix: '/api/auth' });
server.register(candidateRoutes, { prefix: '/api/candidates' });
server.register(channelRoutes, { prefix: '/api/channels' });
server.register(applicationRoutes, { prefix: '/api/applications' });
server.register(screeningRoutes, { prefix: '/api/screening' });
server.register(reviewRoutes, { prefix: '/api/review' });
server.register(auditRoutes, { prefix: '/api/audit' });

server.get('/api/health', async () => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  };
});

const start = async () => {
  try {
    const port = Number(process.env.PORT) || 3000;
    const host = process.env.HOST || '0.0.0.0';

    await server.listen({ port, host });
    console.log(`🚀 服务器启动成功: http://${host}:${port}`);
    console.log(`📚 API文档地址: http://${host}:${port}/docs`);
    console.log(`🔑 默认管理员账号: admin@example.com / admin123`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

if (require.main === module) {
  start();
}

export { server, start };
