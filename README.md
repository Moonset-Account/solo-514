# 口腔诊所复诊提醒与短信模板编排 API 服务

基于 Fastify + TypeScript + Prisma + SQLite 的纯后端 API 服务。

## 技术栈

- **框架**: Fastify
- **语言**: TypeScript
- **ORM**: Prisma
- **数据库**: SQLite
- **文档**: Swagger/OpenAPI

## 快速开始

### 安装依赖

```bash
npm install
```

### 数据库初始化

```bash
# 生成 Prisma Client
npx prisma generate

# 运行数据库迁移
npx prisma migrate dev --name init

# 导入种子数据
npx tsx prisma/seed.ts
```

### 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm run build && npm start
```

服务启动后访问:
- API 服务: http://localhost:3000
- Swagger 文档: http://localhost:3000/docs
- 健康检查: http://localhost:3000/health

## 默认账号

| 用户名 | 密码 | 角色 | 姓名 |
|--------|------|------|------|
| admin | admin123 | ADMIN | 系统管理员 |
| doctor1 | doctor123 | DOCTOR | 张医生 |
| nurse1 | nurse123 | NURSE | 李护士 |
| receptionist1 | reception123 | RECEPTIONIST | 王前台 |

## 主要功能模块

### 1. 对象主档、跟进计划与时间窗管理

- **患者管理**: CRUD、批量导入、条件筛选、标签管理
- **跟进计划**: 状态流转（PENDING → IN_PROGRESS → COMPLETED/CANCELLED）、时间窗分配、优先级
- **时间窗管理**: 配置可预约时间段、星期配置、启用/禁用

### 2. 通知模板版本、变量渲染、发送节奏和撤回

- **模板管理**: 多版本控制、模板类型（REMINDER/CONFIRMATION/FOLLOW_UP/GREETING）
- **变量渲染**: Mustache 模板引擎，支持 patient/followUp/clinic 上下文变量
- **发送渠道**: SMS、WECHAT、APP
- **消息撤回**: 支持在发送前撤回消息

### 3. 触达回执、失败重试、人工补发和静默规则

- **回执处理**: 发送状态回执、交付确认
- **重试机制**: 指数退避重试、最大重试次数限制
- **人工补发**: 支持手动触发重试
- **静默规则**: 免打扰时间段配置、患者级和全局规则

### 4. 审计日志、频控策略、效果统计与导出

- **审计日志**: 记录所有操作、用户行为追踪、IP/UA 记录
- **频控策略**: 每日/每周发送次数限制
- **效果统计**: 发送成功率、渠道分布统计
- **数据导出**: CSV/JSON 格式导出

## API 认证

所有 API （除登录、健康检查、文档外）都需要 Bearer Token 认证。

登录接口: `POST /api/auth/login`

```json
{
  "username": "admin",
  "password": "admin123"
}
```

响应包含 token，后续请求需在 Header 中携带:

```
Authorization: Bearer <token>
```

## 主要 API 端点

### 认证
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息

### 患者管理
- `GET /api/patients` - 患者列表（支持分页、筛选）
- `GET /api/patients/:id` - 获取患者详情
- `POST /api/patients` - 创建患者
- `PUT /api/patients/:id` - 更新患者
- `DELETE /api/patients/:id` - 删除患者（仅 ADMIN）
- `POST /api/patients/batch` - 批量创建患者

### 跟进计划
- `GET /api/follow-ups` - 跟进计划列表
- `GET /api/follow-ups/:id` - 获取详情
- `POST /api/follow-ups` - 创建计划
- `PUT /api/follow-ups/:id` - 更新计划
- `DELETE /api/follow-ups/:id` - 删除（仅 ADMIN）
- `POST /api/follow-ups/batch/status` - 批量更新状态

### 通知模板
- `GET /api/templates` - 模板列表
- `GET /api/templates/:id` - 获取详情
- `POST /api/templates` - 创建模板
- `PUT /api/templates/:id` - 更新模板
- `DELETE /api/templates/:id` - 废弃模板（仅 ADMIN）
- `POST /api/templates/:id/render` - 渲染模板内容
- `POST /api/templates/render` - 渲染自定义内容

### 通知消息
- `GET /api/notifications` - 消息列表
- `GET /api/notifications/:id` - 获取详情
- `POST /api/notifications` - 创建消息（支持幂等）
- `POST /api/notifications/batch` - 批量发送
- `POST /api/notifications/:id/send` - 触发发送
- `POST /api/notifications/:id/recall` - 撤回消息
- `POST /api/notifications/:id/retry` - 重试发送
- `DELETE /api/notifications/:id` - 删除（仅 ADMIN）

### 回执处理
- `GET /api/receipts` - 回执列表
- `POST /api/receipts` - 上传回执
- `POST /api/receipts/webhook` - 批量回执回调

### 静默规则
- `GET /api/silent-rules` - 规则列表
- `POST /api/silent-rules` - 创建规则
- `PUT /api/silent-rules/:id` - 更新规则
- `DELETE /api/silent-rules/:id` - 删除规则（仅 ADMIN）

### 统计与频控
- `GET /api/frequency/rules` - 频控规则列表
- `POST /api/frequency/rules` - 创建规则（仅 ADMIN）
- `PUT /api/frequency/rules/:id` - 更新规则（仅 ADMIN）
- `DELETE /api/frequency/rules/:id` - 删除规则（仅 ADMIN）
- `GET /api/frequency/statistics` - 发送统计
- `GET /api/frequency/statistics/export` - 导出统计数据

### 审计日志
- `GET /api/audit-logs` - 审计日志列表（支持筛选、导出）
- `POST /api/audit-logs` - 记录审计日志
- `GET /api/audit-logs/export` - 导出审计日志

## 错误码设计

| 错误码 | 说明 |
|--------|------|
| 0 | 成功 |
| 1000 | 服务器内部错误 |
| 1001 | 参数验证失败 |
| 1002 | 未授权 |
| 1003 | 无权限 |
| 1004 | 资源不存在 |
| 1005 | 资源冲突 |
| 2001 | 患者不存在 |
| 2002 | 患者已存在 |
| 3001 | 跟进计划不存在 |
| 4001 | 模板不存在 |
| 4004 | 模板渲染失败 |
| 5001 | 通知不存在 |
| 5002 | 幂等键重复 |
| 5003 | 通知已发送 |
| 5004 | 通知无法撤回 |
| 5006 | 重试次数已用尽 |

## 项目结构

```
├── prisma/
│   ├── schema.prisma      # 数据模型定义
│   ├── seed.ts           # 种子数据
│   └── migrations/       # 迁移文件
├── src/
│   ├── middleware/
│   │   └── auth.ts       # 认证中间件
│   ├── routes/
│   │   ├── auth.ts       # 认证路由
│   │   ├── patients.ts   # 患者路由
│   │   ├── followUps.ts  # 跟进计划路由
│   │   ├── timeWindows.ts # 时间窗路由
│   │   ├── templates.ts  # 模板路由
│   │   ├── notifications.ts # 通知路由
│   │   ├── receipts.ts   # 回执路由
│   │   ├── silentRules.ts # 静默规则路由
│   │   ├── auditLogs.ts  # 审计日志路由
│   │   └── frequency.ts  # 频控统计路由
│   ├── utils/
│   │   ├── errors.ts     # 错误定义
│   │   └── template.ts   # 模板渲染
│   ├── lib/
│   │   └── prisma.ts     # Prisma 客户端
│   └── server.ts         # 服务入口
├── .env                  # 环境变量
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## 状态流转

### 通知消息状态
```
PENDING → SCHEDULED → SENDING → SENT → DELIVERED
                           ↓
                        FAILED → (重试)
                           ↓
                        RECALLED  (撤回)
```

### 跟进计划状态
```
PENDING → IN_PROGRESS → COMPLETED
              ↓
          CANCELLED
```

## 开发命令

```bash
npm run dev        # 开发模式
npm run build      # 构建
npm start          # 启动生产服务
npm test           # 运行测试
npm run prisma:generate  # 生成 Prisma Client
npm run prisma:migrate   # 运行迁移
npm run prisma:seed      # 导入种子数据
```

## 注意事项

1. 数据库文件在 `prisma/dev.db`
2. 默认 JWT 密钥在 `.env` 中，生产环境请修改
3. 部分接口需要 ADMIN 角色权限
4. 幂等发送使用 `idempotencyKey` 参数
5. 静默规则会在创建通知时自动检查
