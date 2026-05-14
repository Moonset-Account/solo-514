# 体检中心报告签收提醒与通知追踪 API 服务

基于 Express + TypeScript + Prisma + SQLite 的 RESTful API 服务，提供完整的对象主档管理、通知模板、发送调度、回执处理、审计日志等功能。

## 技术栈

- **Node.js** - 运行环境
- **Express** - Web 框架
- **TypeScript** - 类型系统
- **Prisma** - ORM 数据库工具
- **SQLite** - 本地数据库
- **JWT** - 身份认证
- **Swagger/OpenAPI** - API 文档

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库

```bash
npm run prisma:generate
npm run prisma:migrate
```

### 3. 填充种子数据

```bash
npm run prisma:seed
```

### 4. 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm run build
npm start
```

服务启动后访问:
- API 地址: http://localhost:3000
- Swagger 文档: http://localhost:3000/api-docs
- 健康检查: http://localhost:3000/health

## 默认账号

种子数据中已创建以下用户:

| 用户名 | 密码 | 角色 |
|--------|------|------|
| admin | admin123 | 管理员 (ADMIN) |
| operator | admin123 | 操作员 (OPERATOR) |

## API 接口域

### 1. 认证管理 (`/api/auth`)
- `POST /login` - 用户登录
- `GET /me` - 获取当前用户信息

### 2. 对象主档管理 (`/api/subjects`)
- `POST /` - 创建对象
- `GET /` - 查询对象列表（支持筛选）
- `GET /:id` - 获取对象详情
- `PUT /:id` - 更新对象
- `DELETE /:id` - 删除对象

### 3. 跟进计划与时间窗 (`/api/follow-plans`)
- `POST /` - 创建跟进计划
- `GET /` - 查询计划列表
- `GET /:id` - 获取计划详情
- `PUT /:id` - 更新计划
- `PATCH /:id/status` - 更新计划状态
- `DELETE /:id` - 删除计划

### 4. 通知模板版本 (`/api/templates`)
- `POST /` - 创建模板
- `GET /` - 查询模板列表
- `GET /:id` - 获取模板详情
- `POST /:id/render` - 渲染模板内容
- `POST /:id/version` - 创建新版本
- `PUT /:id` - 更新模板
- `DELETE /:id` - 删除模板

### 5. 通知发送与撤回 (`/api/notifications`)
- `POST /send` - 发送通知
- `POST /batch-send` - 批量发送
- `POST /schedule` - 定时发送
- `POST /:id/recall` - 撤回通知
- `GET /` - 查询通知列表
- `GET /:id` - 获取通知详情
- `POST /:id/retry` - 重试失败通知

### 6. 触达回执 (`/api/receipts`)
- `POST /` - 创建回执
- `GET /` - 查询回执列表
- `GET /:id` - 获取回执详情

### 7. 静默规则与频控 (`/api/silence`)
- `POST /` - 创建静默规则
- `GET /` - 查询规则列表
- `GET /:id` - 获取规则详情
- `PATCH /:id/status` - 更新状态
- `DELETE /:id` - 删除规则
- `POST /frequency` - 创建频控规则
- `GET /frequency/list` - 查询频控规则
- `PATCH /frequency/:id` - 更新频控规则

### 8. 审计与统计 (`/api/analytics`)
- `GET /audit-logs` - 查询审计日志
- `GET /statistics` - 获取发送统计
- `GET /statistics/daily` - 每日统计
- `GET /statistics/subjects` - 按对象统计
- `GET /export/notifications` - 导出通知数据 (JSON/CSV)
- `GET /export/audit-logs` - 导出审计日志 (JSON/CSV)

## 核心功能特性

### 模板渲染
- 支持变量替换
- 自动变量提取
- 必填变量校验

### 幂等发送
- 支持幂等键
- 防止重复发送
- 重复请求自动去重

### 频率控制
- 每日发送上限
- 每小时发送上限
- 最小发送间隔

### 静默规则
- 按日期范围静默
- 按时间段静默
- 按渠道静默
- 按对象静默

### 状态流转
- PENDING → SENDING → SENT → DELIVERED → READ
- 支持 FAILED 状态重试
- 支持 RECALLED 撤回状态

### 审计追踪
- 完整操作日志
- 用户行为记录
- 资源变更历史

## 角色权限

| 权限 | ADMIN | OPERATOR | VIEWER |
|------|-------|----------|--------|
| 登录 | ✅ | ✅ | ✅ |
| 查询数据 | ✅ | ✅ | ✅ |
| 创建数据 | ✅ | ✅ | ❌ |
| 更新数据 | ✅ | ✅ | ❌ |
| 删除数据 | ✅ | ❌ | ❌ |
| 导出数据 | ✅ | ❌ | ❌ |

## 开发命令

```bash
npm run dev              # 开发启动
npm run build            # 构建生产版本
npm start                # 启动生产服务
npm test                 # 运行测试
npm run prisma:generate  # 生成 Prisma Client
npm run prisma:migrate   # 执行数据库迁移
npm run prisma:seed      # 填充种子数据
npm run prisma:studio    # 打开数据库管理界面
```

## 错误码说明

| 错误码 | 说明 |
|--------|------|
| 0 | 成功 |
| 10001 | 系统错误 |
| 10002 | 参数错误 |
| 10003 | 未授权 |
| 10004 | 无权限 |
| 10005 | 资源不存在 |

## 项目结构

```
.
├── prisma/
│   ├── schema.prisma    # 数据库模型
│   └── seed.ts          # 种子数据
├── src/
│   ├── routes/          # 路由
│   ├── middlewares/     # 中间件
│   ├── utils/           # 工具函数
│   ├── app.ts           # 应用配置
│   └── server.ts        # 服务器入口
├── tests/               # 测试文件
├── .env                 # 环境变量
├── package.json
├── tsconfig.json
└── README.md
```
