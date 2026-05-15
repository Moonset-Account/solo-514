export const generateOpenAPIDocument = () => ({
  openapi: "3.1.0",
  info: {
    version: "1.0.0",
    title: "政务补贴申请材料初审与复核 API",
    description: "政务补贴申请材料初审与复核系统API文档",
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "本地开发服务器",
    },
  ],
  tags: [
    { name: "认证", description: "用户认证相关接口" },
    { name: "申请管理", description: "补贴申请管理相关接口" },
    { name: "附件管理", description: "附件管理相关接口" },
    { name: "初筛管理", description: "初筛规则和风险标签相关接口" },
    { name: "审核管理", description: "审核流程和审核记录相关接口" },
    { name: "统计报表", description: "统计数据和导出相关接口" },
    { name: "审计日志", description: "操作审计日志相关接口" },
  ],
  paths: {
    "/api/auth/login": {
      post: {
        tags: ["认证"],
        summary: "用户登录",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  username: { type: "string", description: "用户名" },
                  password: { type: "string", description: "密码" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "登录成功" },
        },
      },
    },
    "/api/applications": {
      get: {
        tags: ["申请管理"],
        summary: "获取申请列表",
        parameters: [
          { name: "page", in: "query", schema: { type: "number", default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "number", default: 10 } },
          { name: "status", in: "query", schema: { type: "string" } },
          { name: "subsidyType", in: "query", schema: { type: "string" } },
          { name: "sourceChannel", in: "query", schema: { type: "string" } },
        ],
        responses: {
          200: { description: "成功" },
        },
      },
      post: {
        tags: ["申请管理"],
        summary: "创建申请",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  applicantName: { type: "string", description: "申请人姓名" },
                  subsidyType: { type: "string", description: "补贴类型" },
                  amount: { type: "number", description: "补贴金额" },
                  sourceChannel: { type: "string", description: "来源渠道" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "创建成功" },
        },
      },
    },
    "/api/applications/{id}": {
      get: {
        tags: ["申请管理"],
        summary: "获取申请详情",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "成功" },
        },
      },
    },
    "/api/applications/{id}/submit": {
      post: {
        tags: ["申请管理"],
        summary: "提交申请",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "提交成功" },
        },
      },
    },
    "/api/applications/{id}/attachments": {
      post: {
        tags: ["附件管理"],
        summary: "添加附件",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "添加成功" },
        },
      },
    },
    "/api/screening/{id}/execute": {
      post: {
        tags: ["初筛管理"],
        summary: "执行初筛",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "初筛完成" },
        },
      },
    },
    "/api/screening/rules": {
      get: {
        tags: ["初筛管理"],
        summary: "获取初筛规则列表",
        responses: {
          200: { description: "成功" },
        },
      },
    },
    "/api/review/{id}/claim": {
      post: {
        tags: ["审核管理"],
        summary: "领取审核任务",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "领取成功" },
        },
      },
    },
    "/api/review/{id}/approve": {
      post: {
        tags: ["审核管理"],
        summary: "审核通过",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "审核成功" },
        },
      },
    },
    "/api/review/{id}/reject": {
      post: {
        tags: ["审核管理"],
        summary: "审核拒绝",
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          200: { description: "拒绝成功" },
        },
      },
    },
    "/api/statistics": {
      get: {
        tags: ["统计报表"],
        summary: "获取统计数据",
        responses: {
          200: { description: "成功" },
        },
      },
    },
    "/api/export/applications": {
      get: {
        tags: ["统计报表"],
        summary: "导出申请数据",
        parameters: [
          { name: "status", in: "query", schema: { type: "string" } },
        ],
        responses: {
          200: { description: "导出成功" },
        },
      },
    },
    "/api/audit-logs": {
      get: {
        tags: ["审计日志"],
        summary: "获取审计日志",
        parameters: [
          { name: "page", in: "query", schema: { type: "number", default: 1 } },
          { name: "pageSize", in: "query", schema: { type: "number", default: 50 } },
        ],
        responses: {
          200: { description: "成功" },
        },
      },
    },
  },
});
