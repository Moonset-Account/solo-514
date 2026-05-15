# 人力外包候选人背景调查复核 API 服务

基于 Fastify + TypeScript + Prisma + SQLite 构建的完整背景调查复核系统。

## 功能特性

### 第一组能力：申请与资料管理
- 候选人信息的创建、查询、更新
- 背景调查申请的创建、提交、查询
- 来源渠道管理
- 附件上传与管理
- 幂等提交支持

### 第二组能力：规则初筛引擎
- 可配置的筛查规则（年龄、学历、身份证格式、黑名单等）
- 自动规则匹配与风险标签命中
- 风险等级计算（LOW/MEDIUM/HIGH/CRITICAL）
- 风险分值与优先级排序
- 规则管理接口

### 第三组能力：人工复核流程
- 复核任务队列领取与释放
- 复核意见提交与流转
- 支持通过/驳回/退回操作
- 复核意见链（父子回复）
- 批量复核功能
- 状态回查与历史记录

### 第四组能力：审计与统计
- 完整操作审计日志
- 数据看板与统计概览
- 申请趋势分析
- 风险分布统计
- 来源渠道统计
- 数据导出功能

### 通用功能
- JWT 身份认证
- RBAC 权限控制（ADMIN/REVIEWER/SUBMITTER/VIEWER）
- 分页查询与条件过滤
- 统一错误码体系
- OpenAPI/Swagger 文档
- 自动化测试

## 技术栈

- **框架**: Fastify 4.x
- **语言**: TypeScript 5.x
- **ORM**: Prisma 5.x
- **数据库**: SQLite 3
- **测试**: Vitest
- **文档**: Swagger/OpenAPI
- **认证**: JWT

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库

```bash
# 生成 Prisma Client
npm run prisma:generate

# 执行数据库迁移
npm run prisma:migrate

# 初始化种子数据
npm run prisma:seed
```

### 3. 启动开发服务器

```bash
npm run dev
```

服务器将在 http://localhost:3000 启动

### 4. 访问 API 文档

打开浏览器访问: http://localhost:3000/docs

### 5. 运行测试

```bash
npm test
```

## 默认账号

种子数据已创建以下测试账号：

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 管理员 | admin@example.com | admin123 |
| 复核员 | reviewer1@example.com | review123 |
| 复核员 | reviewer2@example.com | review123 |
| 提交员 | submitter@example.com | submit123 |
| 查看员 | viewer@example.com | view123 |

## API 接口概览

### 认证接口
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户信息

### 候选人管理
- `POST /api/candidates` - 创建候选人
- `GET /api/candidates` - 分页查询候选人列表
- `GET /api/candidates/:id` - 获取候选人详情
- `PUT /api/candidates/:id` - 更新候选人信息

### 来源渠道
- `GET /api/channels` - 获取所有渠道
- `POST /api/channels` - 创建渠道（管理员）

### 申请管理
- `POST /api/applications` - 创建申请（幂等）
- `POST /api/applications/:id/submit` - 提交申请
- `GET /api/applications` - 分页查询申请列表
- `GET /api/applications/:id` - 获取申请详情
- `POST /api/applications/:id/attachments` - 添加附件
- `GET /api/applications/:id/attachments` - 获取附件列表

### 规则筛查
- `POST /api/screening/:id/run` - 执行筛查
- `GET /api/screening/rules` - 获取所有规则
- `POST /api/screening/rules` - 创建规则（管理员）
- `GET /api/screening/:id/results` - 获取筛查结果

### 复核流程
- `POST /api/review/queue/claim` - 领取复核任务
- `POST /api/review/queue/:id/release` - 释放复核任务
- `GET /api/review/queue/my` - 我的待复核任务
- `POST /api/review/:id/review` - 提交复核意见
- `GET /api/review/:id/reviews` - 获取复核意见链
- `POST /api/review/batch-review` - 批量复核（管理员）

### 审计与统计
- `GET /api/audit` - 获取审计日志（管理员）
- `GET /api/audit/statistics/dashboard` - 获取看板统计
- `GET /api/audit/statistics/trend` - 获取申请趋势
- `GET /api/audit/export/applications` - 导出申请数据

## 错误码说明

| 错误码 | 说明 |
|--------|------|
| 00000 | 成功 |
| A0001 | 参数校验失败 |
| B0001 | 认证失败 |
| B0002 | Token 已过期 |
| B0003 | 权限不足 |
| C0001 | 用户不存在 |
| D0001 | 申请记录不存在 |
| D0003 | 幂等键重复 |
| E0001 | 候选人不存在 |
| Z0001 | 系统内部错误 |

## 数据模型

主要实体关系：

```
User (1) --> (N) Application (提交人)
User (1) --> (N) Application (被分配)
User (1) --> (N) Review
User (1) --> (N) AuditLog
User (1) --> (N) Attachment

Candidate (1) --> (N) Application

SourceChannel (1) --> (N) Application

Application (1) --> (N) Attachment
Application (1) --> (N) ScreenResult
Application (1) --> (N) Review
Application (1) --> (N) AuditLog

ScreeningRule (1) --> (N) ScreenResult

Review (1) --> (N) Review (子回复)
```

## 项目结构

```
.
├── prisma/
│   ├── schema.prisma    # 数据库模型定义
│   ├── seed.ts          # 种子数据
│   └── dev.db           # SQLite 数据库文件
├── src/
│   ├── lib/             # 通用库
│   │   ├── prisma.ts    # Prisma 客户端
│   │   ├── auth.ts      # 认证相关
│   │   ├── audit.ts     # 审计相关
│   │   ├── utils.ts     # 工具函数
│   │   └── screening-engine.ts  # 筛查引擎
│   ├── types/
│   │   └── error-codes.ts      # 错误码定义
│   ├── routes/           # 路由模块
│   │   ├── auth.ts
│   │   ├── candidates.ts
│   │   ├── channels.ts
│   │   ├── applications.ts
│   │   ├── screening.ts
│   │   ├── review.ts
│   │   └── audit.ts
│   ├── server.ts         # 服务器入口
│   └── server.test.ts    # 测试文件
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 状态流转

申请状态流转图：

```
DRAFT (草稿)
    ↓ 提交
SUBMITTED (已提交)
    ↓ 执行筛查
SCREENING (筛查中)
    ↓ 筛查完成
PENDING_REVIEW (待复核)
    ↓ 领取任务
UNDER_REVIEW (复核中)
    ├─→ APPROVED (已通过)
    ├─→ REJECTED (已拒绝)
    └─→ RETURNED (退回补充)
             ↓ 重新提交
        SUBMITTED
```

## 许可证

MIT
