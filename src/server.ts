import fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import authPlugin from './middleware/auth';
import prisma from './lib/prisma';
import { AppError } from './utils/errors';
import patientRoutes from './routes/patients';
import followUpRoutes from './routes/followUps';
import timeWindowRoutes from './routes/timeWindows';
import templateRoutes from './routes/templates';
import notificationRoutes from './routes/notifications';
import receiptRoutes from './routes/receipts';
import silentRuleRoutes from './routes/silentRules';
import auditLogRoutes from './routes/auditLogs';
import frequencyRoutes from './routes/frequency';
import authRoutes from './routes/auth';

const app = fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

app.register(cors, {
  origin: true,
});

app.register(swagger, {
  openapi: {
    info: {
      title: '口腔诊所复诊提醒与短信模板编排API',
      description: '提供患者管理、跟进计划、通知模板、消息发送等功能',
      version: '1.0.0',
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: '开发服务器',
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
    security: [{ bearerAuth: [] }],
  },
});

app.register(swaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'list',
    deepLinking: false,
  },
});

app.register(authPlugin);

app.setErrorHandler((error, request, reply) => {
  if (error instanceof AppError) {
    reply.status(400).send({
      success: false,
      error: error.toJSON(),
    });
  } else if (error.validation) {
    reply.status(400).send({
      success: false,
      error: {
        code: 1001,
        message: '参数验证失败',
        details: error.validation,
      },
    });
  } else {
    request.log.error(error);
    reply.status(500).send({
      success: false,
      error: {
        code: 1000,
        message: '服务器内部错误',
      },
    });
  }
});

app.get('/health', async (request, reply) => {
  return {
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  };
});

app.register(authRoutes, { prefix: '/api/auth' });
app.register(patientRoutes, { prefix: '/api/patients' });
app.register(followUpRoutes, { prefix: '/api/follow-ups' });
app.register(timeWindowRoutes, { prefix: '/api/time-windows' });
app.register(templateRoutes, { prefix: '/api/templates' });
app.register(notificationRoutes, { prefix: '/api/notifications' });
app.register(receiptRoutes, { prefix: '/api/receipts' });
app.register(silentRuleRoutes, { prefix: '/api/silent-rules' });
app.register(auditLogRoutes, { prefix: '/api/audit-logs' });
app.register(frequencyRoutes, { prefix: '/api/frequency' });

const start = async () => {
  try {
    await prisma.$connect();
    await app.listen({ port: 3000, host: '0.0.0.0' });
    console.log('🚀 服务器已启动: http://localhost:3000');
    console.log('📚 API文档: http://localhost:3000/docs');
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
