import Koa from 'koa';
import Router from 'koa-router';

const swaggerRouter = new Router();

const swaggerDoc = {
  openapi: '3.0.0',
  info: {
    title: '养老机构家属探视预约提醒与回执 API',
    version: '1.0.0',
    description: '养老机构管理系统的后端API服务',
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
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        summary: '健康检查',
        description: '检查服务是否正常运行',
        tags: ['System'],
        responses: {
          200: {
            description: '服务正常',
          },
        },
      },
    },
    '/api/auth/login': {
      post: {
        summary: '用户登录',
        description: '使用用户名和密码登录获取令牌',
        tags: ['Authentication'],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  username: { type: 'string', example: 'admin' },
                  password: { type: 'string', example: 'admin123' },
                },
                required: ['username', 'password'],
              },
            },
          },
        },
        responses: {
          200: {
            description: '登录成功',
          },
          401: {
            description: '认证失败',
          },
        },
      },
    },
    '/api/elders': {
      get: {
        summary: '获取老人列表',
        tags: ['Elders'],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'number' } },
          { name: 'pageSize', in: 'query', schema: { type: 'number' } },
        ],
        responses: { 200: { description: '成功' } },
      },
      post: {
        summary: '创建老人档案',
        tags: ['Elders'],
        responses: { 201: { description: '创建成功' } },
      },
    },
    '/api/appointments': {
      get: {
        summary: '获取预约列表',
        tags: ['Appointments'],
        responses: { 200: { description: '成功' } },
      },
      post: {
        summary: '创建预约',
        tags: ['Appointments'],
        responses: { 201: { description: '创建成功' } },
      },
    },
    '/api/notification-templates': {
      get: {
        summary: '获取通知模板列表',
        tags: ['Notifications'],
        responses: { 200: { description: '成功' } },
      },
      post: {
        summary: '创建通知模板',
        tags: ['Notifications'],
        responses: { 201: { description: '创建成功' } },
      },
    },
    '/api/notifications/send': {
      post: {
        summary: '发送通知',
        tags: ['Notifications'],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  templateId: { type: 'string' },
                  recipient: { type: 'string' },
                  channel: { type: 'string', enum: ['sms', 'email', 'push'] },
                },
              },
            },
          },
        },
        responses: { 201: { description: '发送成功' } },
      },
    },
    '/api/notifications/batch-send': {
      post: {
        summary: '批量发送通知',
        tags: ['Notifications'],
        responses: { 200: { description: '批量发送完成' } },
      },
    },
    '/api/notifications/{id}/revoke': {
      post: {
        summary: '撤回通知',
        tags: ['Notifications'],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: '撤回成功' } },
      },
    },
    '/api/receipts/webhook': {
      post: {
        summary: '接收回执回调',
        tags: ['Receipts'],
        responses: { 201: { description: '回执接收成功' } },
      },
    },
    '/api/silence-rules': {
      get: {
        summary: '获取静默规则列表',
        tags: ['Rules'],
        responses: { 200: { description: '成功' } },
      },
      post: {
        summary: '创建静默规则',
        tags: ['Rules'],
        responses: { 201: { description: '创建成功' } },
      },
    },
    '/api/frequency-policies': {
      get: {
        summary: '获取频控策略列表',
        tags: ['Rules'],
        responses: { 200: { description: '成功' } },
      },
      post: {
        summary: '创建频控策略',
        tags: ['Rules'],
        responses: { 201: { description: '创建成功' } },
      },
    },
    '/api/audit-logs': {
      get: {
        summary: '获取审计日志',
        tags: ['Audit'],
        responses: { 200: { description: '成功' } },
      },
    },
    '/api/statistics/overview': {
      get: {
        summary: '获取统计概览',
        tags: ['Statistics'],
        responses: { 200: { description: '成功' } },
      },
    },
    '/api/statistics/export-csv': {
      get: {
        summary: '导出CSV',
        tags: ['Statistics'],
        responses: { 200: { description: '导出成功' } },
      },
    },
  },
};

swaggerRouter.get('/swagger.json', async (ctx) => {
  ctx.body = swaggerDoc;
});

swaggerRouter.get('/swagger', async (ctx) => {
  ctx.body = `
<!DOCTYPE html>
<html>
<head>
  <title>养老机构探视预约 API 文档</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
  <style>
    html { box-sizing: border-box; overflow: -moz-scrollbars-vertical; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '/swagger.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [SwaggerUIBundle.presets.apis],
        layout: "BaseLayout",
      });
    };
  </script>
</body>
</html>
  `;
  ctx.type = 'text/html';
});

export function setupSwagger(app: Koa) {
  app.use(swaggerRouter.routes()).use(swaggerRouter.allowedMethods());
}
