export const generateOpenAPIDocument = () => {
  return {
    openapi: "3.0.0",
    info: {
      title: "政务补贴申请材料初审与复核 API",
      version: "1.0.0",
      description: "提供政务补贴申请的提交、初筛、审核、统计等功能",
    },
    servers: [
      {
        url: "http://localhost:3000",
        description: "本地开发服务器",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        Application: {
          type: "object",
          properties: {
            id: { type: "string" },
            applicationNo: { type: "string" },
            applicantName: { type: "string" },
            subsidyType: { type: "string" },
            amount: { type: "number" },
            status: { type: "string" },
            sourceChannel: { type: "string" },
            priority: { type: "number" },
            riskLevel: { type: "string" },
            createdAt: { type: "number" },
            updatedAt: { type: "number" },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string" },
            username: { type: "string" },
            name: { type: "string" },
            role: { type: "string" },
            department: { type: "string" },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["username", "password"],
          properties: {
            username: { type: "string" },
            password: { type: "string" },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                token: { type: "string" },
                user: { $ref: "#/components/schemas/User" },
              },
            },
          },
        },
        CreateApplicationRequest: {
          type: "object",
          required: ["applicantName", "subsidyType", "amount"],
          properties: {
            applicantName: { type: "string" },
            subsidyType: { type: "string" },
            amount: { type: "number" },
            sourceChannel: { type: "string" },
            contactInfo: { type: "string" },
            description: { type: "string" },
          },
        },
        ApplicationListResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: { $ref: "#/components/schemas/Application" },
                },
                total: { type: "number" },
                page: { type: "number" },
                pageSize: { type: "number" },
              },
            },
          },
        },
        StatisticsResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "object",
              properties: {
                totalApplications: { type: "number" },
                pendingCount: { type: "number" },
                reviewingCount: { type: "number" },
                approvedCount: { type: "number" },
                rejectedCount: { type: "number" },
                totalApprovedAmount: { type: "number" },
                approvalRate: { type: "string" },
              },
            },
          },
        },
        AuditLog: {
          type: "object",
          properties: {
            id: { type: "string" },
            action: { type: "string" },
            applicationId: { type: "string" },
            userId: { type: "string" },
            userName: { type: "string" },
            details: { type: "string" },
            createdAt: { type: "number" },
          },
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
    paths: {
      "/api/auth/login": {
        post: {
          tags: ["认证"],
          summary: "用户登录",
          description: "使用用户名和密码登录获取 JWT token",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/LoginRequest" },
              },
            },
          },
          responses: {
            "200": {
              description: "登录成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/LoginResponse" },
                },
              },
            },
            "401": {
              description: "用户名或密码错误",
            },
          },
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["认证"],
          summary: "获取当前用户信息",
          description: "获取当前登录用户的详细信息",
          responses: {
            "200": {
              description: "获取成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/LoginResponse" },
                },
              },
            },
            "401": {
              description: "未授权",
            },
          },
        },
      },
      "/api/applications": {
        get: {
          tags: ["申请管理"],
          summary: "获取申请列表",
          description: "分页查询申请列表，支持按状态过滤",
          parameters: [
            {
              name: "page",
              in: "query",
              description: "页码",
              schema: { type: "integer", default: 1 },
            },
            {
              name: "pageSize",
              in: "query",
              description: "每页数量",
              schema: { type: "integer", default: 10 },
            },
            {
              name: "status",
              in: "query",
              description: "申请状态",
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "获取成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/ApplicationListResponse" },
                },
              },
            },
          },
        },
        post: {
          tags: ["申请管理"],
          summary: "创建申请",
          description: "创建新的补贴申请",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CreateApplicationRequest" },
              },
            },
          },
          responses: {
            "200": {
              description: "创建成功",
            },
          },
        },
      },
      "/api/applications/{id}": {
        get: {
          tags: ["申请管理"],
          summary: "获取申请详情",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "获取成功",
            },
          },
        },
      },
      "/api/applications/{id}/submit": {
        post: {
          tags: ["申请管理"],
          summary: "提交申请",
          description: "提交草稿状态的申请进行初筛",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "提交成功",
            },
          },
        },
      },
      "/api/applications/{id}/attachments": {
        post: {
          tags: ["申请管理"],
          summary: "添加附件",
          description: "为申请添加附件材料",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    fileName: { type: "string" },
                    fileType: { type: "string" },
                    fileSize: { type: "number" },
                    fileUrl: { type: "string" },
                    category: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "附件添加成功",
            },
          },
        },
      },
      "/api/applications/batch-update": {
        post: {
          tags: ["申请管理"],
          summary: "批量更新状态",
          description: "批量更新多个申请的状态",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    ids: { type: "array", items: { type: "string" } },
                    status: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "更新成功",
            },
          },
        },
      },
      "/api/screening/{id}/execute": {
        post: {
          tags: ["初筛管理"],
          summary: "执行初筛",
          description: "对申请执行规则初筛并标记风险标签",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "初筛完成",
            },
          },
        },
      },
      "/api/screening/rules": {
        get: {
          tags: ["初筛管理"],
          summary: "获取初筛规则列表",
          responses: {
            "200": {
              description: "获取成功",
            },
          },
        },
      },
      "/api/screening/priority-queue": {
        get: {
          tags: ["初筛管理"],
          summary: "获取优先级队列",
          responses: {
            "200": {
              description: "获取成功",
            },
          },
        },
      },
      "/api/review/{id}/claim": {
        post: {
          tags: ["审核管理"],
          summary: "领取审核任务",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "领取成功",
            },
          },
        },
      },
      "/api/review/{id}/release": {
        post: {
          tags: ["审核管理"],
          summary: "释放审核任务",
          description: "释放已领取的审核任务，使其可被其他审核员领取",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "释放成功",
            },
          },
        },
      },
      "/api/review/{id}/approve": {
        post: {
          tags: ["审核管理"],
          summary: "审核通过",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    opinion: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "审核通过",
            },
          },
        },
      },
      "/api/review/{id}/reject": {
        post: {
          tags: ["审核管理"],
          summary: "驳回申请",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    opinion: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "驳回成功",
            },
          },
        },
      },
      "/api/review/{id}/return": {
        post: {
          tags: ["审核管理"],
          summary: "退回修改",
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    opinion: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "退回成功",
            },
          },
        },
      },
      "/api/statistics": {
        get: {
          tags: ["统计报表"],
          summary: "获取统计数据",
          responses: {
            "200": {
              description: "获取成功",
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/StatisticsResponse" },
                },
              },
            },
          },
        },
      },
      "/api/export/applications": {
        get: {
          tags: ["统计报表"],
          summary: "导出申请数据",
          parameters: [
            {
              name: "status",
              in: "query",
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "导出成功",
              content: {
                "text/csv": {},
              },
            },
          },
        },
      },
      "/api/audit-logs": {
        get: {
          tags: ["审计日志"],
          summary: "查询审计日志",
          parameters: [
            {
              name: "page",
              in: "query",
              schema: { type: "integer", default: 1 },
            },
            {
              name: "pageSize",
              in: "query",
              schema: { type: "integer", default: 20 },
            },
            {
              name: "action",
              in: "query",
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": {
              description: "获取成功",
            },
          },
        },
      },
    },
  };
};
