# 养老机构家属探视预约提醒与回执 API 服务

基于 Koa + TypeScript + Drizzle ORM + SQLite 的纯后端 API 服务。

## 技术栈

- **框架**: Koa
- **语言**: TypeScript
- **ORM**: Drizzle ORM
- **数据库**: SQLite
- **文档**: Swagger UI
- **验证**: Zod
- **鉴权**: JWT

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库

```bash
# 生成数据库迁移
npm run db:generate

# 执行迁移
npm run db:migrate

# 初始化种子数据
npm run db:seed
```

### 3. 启动服务

```bash
# 开发模式
npm run dev

# 构建
npm run build

# 生产模式
npm start
```

服务默认运行在 http://localhost:3000

## 默认账号

- **管理员**: admin / admin123
- **工作人员**: staff1 / staff123
- **护士**: nurse1 / nurse123

## API 文档

启动服务后访问 Swagger UI: http://localhost:3000/swagger

## 接口域说明

### 1. 对象主档、跟进计划与时间窗管理

- `GET /api/elders` - 获取老人列表
- `POST /api/elders` - 创建老人档案
- `GET /api/elders/:id` - 获取老人详情
- `GET /api/elders/:id/family-members` - 获取老人家属
- `GET /api/appointments` - 获取预约列表
- `POST /api/appointments` - 创建预约
- `PATCH /api/appointments/:id/status` - 更新预约状态
- `GET /api/time-windows` - 获取探视时间窗
- `GET /api/follow-up-plans` - 获取跟进计划
- `POST /api/follow-up-plans` - 创建跟进计划

### 2. 通知模板版本、变量渲染、发送节奏和撤回

- `GET /api/notification-templates` - 获取模板列表
- `POST /api/notification-templates` - 创建模板
- `POST /api/notification-templates/:id/render` - 渲染模板变量
- `POST /api/notifications/send` - 发送通知
- `POST /api/notifications/batch-send` - 批量发送
- `POST /api/notifications/:id/revoke` - 撤回通知

### 3. 触达回执、失败重试、人工补发和静默规则

- `POST /api/receipts/webhook` - 接收回执回调
- `GET /api/receipts` - 获取回执列表
- `GET /api/retry-queue` - 获取重试队列
- `POST /api/retry-queue/process-due` - 处理到期重试
- `POST /api/notifications/:id/retry` - 重试失败通知
- `POST /api/notifications/:id/resend` - 人工补发
- `GET /api/silence-rules` - 获取静默规则
- `POST /api/silence-rules` - 创建静默规则

### 4. 审计日志、频控策略、效果统计与导出

- `GET /api/audit-logs` - 获取审计日志
- `GET /api/frequency-policies` - 获取频控策略
- `POST /api/frequency-policies` - 创建频控策略
- `GET /api/statistics/overview` - 获取统计概览
- `GET /api/statistics/notifications-by-day` - 按日统计
- `GET /api/statistics/export-csv` - 导出 CSV
- `GET /api/statistics/export-json` - 导出 JSON

## 核心特性

### 角色鉴权

- `admin` - 管理员，拥有所有权限
- `staff` - 工作人员，可以管理老人、预约、发送通知
- `nurse` - 护士，可以查看老人、确认预约签到

### 幂等发送

- 通过 `X-Idempotency-Key` 请求头实现幂等性
- 重复请求返回第一次的结果

### 防重复提醒

- 频控策略：每小时/每天/每周限制
- 静默规则：指定时间段不发送

### 通知状态流转

```
pending → sending → sent → delivered
            ↓
          failed → retry → sending → ...
            ↓
          revoked
            ↓
          cancelled
```

## 数据库结构

主要数据表：

- `users` - 用户表
- `elders` - 老人表
- `family_members` - 家属表
- `visit_appointments` - 探视预约表
- `time_windows` - 时间窗表
- `follow_up_plans` - 跟进计划表
- `notification_templates` - 通知模板表
- `notification_logs` - 通知日志表
- `delivery_receipts` - 触达回执表
- `retry_queue` - 重试队列表
- `silence_rules` - 静默规则表
- `audit_logs` - 审计日志表
- `frequency_policies` - 频控策略表

## 测试

```bash
# 运行测试
npm test
```

## 项目结构

```
src/
├── db/
│   ├── index.ts          # 数据库连接
│   ├── schema.ts         # 数据库模型
│   └── seed.ts           # 种子数据
├── middleware/
│   ├── auth.ts           # 认证中间件
│   ├── errorHandler.ts   # 错误处理
│   └── validateRequest.ts # 请求验证
├── routes/
│   ├── auth.ts           # 认证路由
│   ├── elders.ts         # 老人管理
│   ├── appointments.ts   # 预约管理
│   ├── timeWindows.ts    # 时间窗
│   ├── followUpPlans.ts  # 跟进计划
│   ├── notificationTemplates.ts # 通知模板
│   ├── notifications.ts  # 通知发送
│   ├── receipts.ts       # 触达回执
│   ├── retryQueue.ts     # 重试队列
│   ├── silenceRules.ts   # 静默规则
│   ├── auditLogs.ts      # 审计日志
│   ├── frequencyPolicies.ts # 频控策略
│   └── statistics.ts     # 统计导出
├── utils/
│   ├── errors.ts         # 错误定义
│   ├── jwt.ts            # JWT 工具
│   └── response.ts       # 响应格式
├── swagger.ts            # Swagger 配置
└── index.ts              # 入口文件
```
