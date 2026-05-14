import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

dotenv.config();

import authRoutes from './routes/auth';
import subjectRoutes from './routes/subjects';
import followPlanRoutes from './routes/followPlans';
import templateRoutes from './routes/templates';
import notificationRoutes from './routes/notifications';
import receiptRoutes from './routes/receipts';
import silenceRoutes from './routes/silence';
import analyticsRoutes from './routes/analytics';

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: '体检中心报告签收提醒与通知追踪 API',
      version: '1.0.0',
      description: 'RESTful API 服务，支持对象主档管理、通知模板、发送调度、回执处理、审计日志等功能',
    },
    servers: [
      {
        url: `http://localhost:${process.env.PORT || 3000}`,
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
  apis: ['./src/routes/*.ts'],
};

const swaggerSpecs = swaggerJsdoc(swaggerOptions);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpecs, { explorer: true }));

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/follow-plans', followPlanRoutes);
app.use('/api/templates', templateRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/silence', silenceRoutes);
app.use('/api/analytics', analyticsRoutes);

app.use((req: Request, res: Response) => {
  res.status(404).json({
    code: 404,
    message: '路由不存在',
    path: req.path,
  });
});

app.use((err: any, req: Request, res: Response) => {
  console.error('未捕获的错误:', err);
  res.status(500).json({
    code: 500,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

export default app;
