# 医疗器械注册资料审查与补件流转 API 服务

## 技术栈

- **后端框架**: Hono
- **语言**: TypeScript
- **ORM**: Drizzle ORM
- **数据库**: SQLite (libSQL)
- **测试**: Vitest

## 功能特性

### 1. 申请/资料提交登记
- 注册申请创建
- 来源渠道管理
- 附件上传关联
- 幂等提交支持

### 2. 规则初筛、风险标签命中和优先级排序
- 自动规则引擎
- 风险标签匹配
- 智能优先级排序
- 多规则组合评估

### 3. 人工复核、驳回重提、复核意见链
- 审核流程管理
- 驳回与重提
- 多级审核意见
- 意见链追踪

### 4. 审计日志、统计报表、队列领取释放与结果导出
- 完整审计追踪
- 实时统计报表
- 审核队列管理
- 数据导出功能

## 快速开始

### 前置条件

- Node.js 18+
- npm 或 yarn

### 安装依赖

```bash
npm install
```

### 初始化数据库

```bash
# 创建数据库表
npm run db:migrate

# 填充种子数据
npm run db:seed

# 或一键执行
npm run db:setup
```

### 启动服务

```bash
# 开发模式
npm run dev

# 生产模式
npm run build
npm start
```

服务将在 `http://localhost:3000` 启动

### 访问 API 文档

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/openapi.json`

## API 接口

### 申请管理 (`/api/applications`)

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/` | 创建申请 |
| POST | `/submit` | 提交申请 |
| GET | `/` | 分页查询申请列表 |
| GET | `/:id` | 获取申请详情 |
| GET | `/:id/attachments` | 获取附件列表 |
| GET | `/:id/history` | 获取状态变更历史 |
| POST | `/batch-status` | 批量更新状态 |

### 初筛管理 (`/api/screening`)

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/evaluate` | 执行规则初筛 |
| GET | `/:applicationId/tags` | 获取风险标签 |
| POST | `/rules` | 创建筛选规则 |
| GET | `/rules` | 获取规则列表 |

### 审核管理 (`/api/review`)

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/approve` | 审核通过 |
| POST | `/reject` | 审核驳回 |
| POST | `/request-info` | 要求补正 |
| POST | `/comments` | 添加审核意见 |
| GET | `/applications/:applicationId/comments` | 获取意见列表 |
| POST | `/comments/:commentId/close` | 关闭意见 |
| POST | `/comments/:commentId/address` | 标记已处理 |
| POST | `/comments/reply` | 回复意见 |

### 队列管理 (`/api/queue`)

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/claim` | 领取队列项 |
| POST | `/release` | 释放队列项 |
| GET | `/:queueName` | 获取队列列表 |

### 报表管理 (`/api/reports`)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | `/statistics` | 获取统计数据 |
| GET | `/audit-logs` | 获取审计日志 |
| GET | `/export/applications` | 导出申请数据 |

## 认证说明

所有 API 请求需要在 Header 中携带以下信息：

```
X-User-ID: 用户唯一标识
X-User-Name: 用户姓名
X-User-Role: 用户角色 (APPLICANT/REVIEWER/ADMIN/AUDITOR)
```

## 状态流转

申请状态包括：
- `DRAFT`: 草稿
- `SUBMITTED`: 已提交
- `SCREENING`: 初筛中
- `PENDING_REVIEW`: 待审核
- `UNDER_REVIEW`: 审核中
- `REJECTED`: 已驳回
- `APPROVED`: 已通过
- `RE_SUBMITTED`: 重新提交

## 项目结构

```
├── src/
│   ├── index.ts              # 应用入口
│   ├── routes/               # 路由模块
│   │   ├── applications.ts
│   │   ├── screening.ts
│   │   ├── review.ts
│   │   ├── queue.ts
│   │   └── reports.ts
│   ├── services/             # 业务逻辑
│   │   ├── application.service.ts
│   │   ├── screening.service.ts
│   │   ├── review.service.ts
│   │   ├── report.service.ts
│   │   └── audit.service.ts
│   ├── db/                   # 数据库相关
│   │   ├── index.ts
│   │   ├── schema.ts
│   │   ├── migrate.ts
│   │   └── seed.ts
│   ├── types/                # 类型定义
│   │   └── index.ts
│   ├── middleware/           # 中间件
│   │   └── auth.ts
│   ├── utils/                # 工具函数
│   │   ├── response.ts
│   │   └── pagination.ts
│   └── tests/                # 测试文件
├── data/                     # SQLite 数据库文件
├── package.json
├── tsconfig.json
├── drizzle.config.ts
└── .env
```

## 运行测试

```bash
# 运行所有测试
npm run test

# 监听模式运行测试
npm run test:watch
```

## 简化点说明

1. **认证方式简化**: 使用 Header 传递用户信息，未集成 OAuth/JWT
2. **文件存储简化**: 附件只存储 URL，未实现实际文件上传
3. **通知功能简化**: 未实现邮件/短信通知
4. **权限简化**: 基于角色的简单权限控制，未实现细粒度权限矩阵

## 剩余问题和优化点

1. 完善数据库迁移和版本管理
2. 添加请求限流和防刷机制
3. 实现软删除功能
4. 添加数据验证和清洗
5. 优化复杂查询性能
6. 添加更多单元测试和集成测试
7. 实现 WebSocket 实时通知
8. 添加数据备份和恢复机制

## 验证结果

项目已完成以下验证：
- ✅ 数据库表结构创建成功
- ✅ 种子数据填充成功
- ✅ API 路由注册正常
- ✅ OpenAPI 文档生成正常
- ✅ 基础业务逻辑实现完成
