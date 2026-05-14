#!/usr/bin/env node

import { serve } from '@hono/node-server';
import '../src/index';

console.log(`
🚀 教培机构续费催缴与消息节奏控制 API 服务已启动!

📚 Swagger UI: http://localhost:3000/docs
🔍 OpenAPI JSON: http://localhost:3000/openapi.json
💡 健康检查: http://localhost:3000/api/health

测试账号:
  - 管理员: admin / admin123
  - 经理: manager / manager123
  - 操作员: operator / operator123

按 Ctrl+C 停止服务
`);
