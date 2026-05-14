# 教培机构续费催缴与消息节奏控制 API

## 技术栈
- Hono + TypeScript
- Drizzle ORM + SQLite
- Zod 验证
- JWT 鉴权
- Swagger/OpenAPI 文档

## 快速开始

### 1. 安装依赖
```bash
npm install
```

### 2. 数据库迁移
```bash
npm run db:generate
npm run db:migrate
```

### 3. 初始化种子数据
```bash
npm run db:seed
```

### 4. 启动服务
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 5. 查看文档
- Swagger UI: http://localhost:3000/docs
- OpenAPI JSON: http://localhost:3000/openapi.json

## 测试账号
- 管理员: admin / admin123
- 经理: manager / manager123
- 操作员: operator / operator123

## 接口域

### 1. 对象主档、跟进计划与时间窗管理
- `/api/students/*` - 学员管理
- `/api/followup/*` - 跟进计划
- `/api/time-windows/*` - 时间窗配置

### 2. 通知模板版本、变量渲染、发送节奏和撤回
- `/api/templates/*` - 模板管理
- `/api/messages/send` - 发送消息
- `/api/messages/batch` - 批量发送
- `/api/messages/:id/cancel` - 撤回消息

### 3. 触达回执、失败重试、人工补发和静默规则
- `/api/receipts/*` - 回执处理
- `/api/messages/:id/retry` - 重试发送
- `/api/silent-rules/*` - 静默规则

### 4. 审计日志、频控策略、效果统计与导出
- `/api/audit-logs/*` - 审计日志
- `/api/policies/*` - 频控策略
- `/api/statistics/*` - 统计与导出

## 核心特性

### 角色鉴权
- **admin**: 所有权限
- **manager**: 业务管理权限
- **operator**: 基础操作权限

### 幂等发送
- 支持 `idempotentKey` 参数防止重复发送
- 相同 `(templateId, studentId, type)` 组合自动去重

### 频控策略
- 日发送次数限制
- 周发送次数限制
- 月发送次数限制

### 静默规则
- 按时间段或特定学员设置静默期
- 静默期内不发送任何消息

### 状态流转
- `pending` → `sent` → `delivered` (成功)
- `pending` → `sent` → `failed` → `retried` (重试)
- `pending` → `cancelled` (撤回)

## 命令
```bash
npm run dev          # 开发启动
npm run build        # 构建
npm test             # 运行测试
npm run db:seed      # 种子数据
npm run db:studio    # 数据库可视化
```
