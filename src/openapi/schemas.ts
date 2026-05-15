import { z } from "zod";
import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";

extendZodWithOpenApi(z);

export const ApplicationSchema = z
  .object({
    id: z.string().uuid().describe("申请ID"),
    applicationNo: z.string().describe("申请编号"),
    applicantId: z.string().uuid().optional().describe("申请人ID"),
    applicantName: z.string().describe("申请人姓名"),
    subsidyType: z.string().describe("补贴类型"),
    amount: z.number().positive().describe("补贴金额"),
    status: z
      .enum(["draft", "submitted", "screening", "screened", "reviewing", "approved", "rejected", "returned"])
      .describe("申请状态"),
    sourceChannel: z.string().describe("来源渠道"),
    priority: z.number().describe("优先级"),
    riskLevel: z.enum(["low", "medium", "high"]).describe("风险等级"),
    currentReviewerId: z.string().uuid().optional().describe("当前审核员ID"),
    submittedAt: z.date().optional().describe("提交时间"),
    createdAt: z.date().describe("创建时间"),
    updatedAt: z.date().describe("更新时间"),
  })
  .openapi("Application", { description: "补贴申请" });

export const CreateApplicationSchema = z
  .object({
    applicantName: z.string().describe("申请人姓名"),
    subsidyType: z.string().describe("补贴类型"),
    amount: z.number().positive().describe("补贴金额"),
    sourceChannel: z.string().describe("来源渠道"),
  })
  .openapi("CreateApplication", { description: "创建申请请求" });

export const SubmitApplicationSchema = z
  .object({
    id: z.string().uuid().describe("申请ID"),
  })
  .openapi("SubmitApplication", { description: "提交申请请求" });

export const BatchUpdateStatusSchema = z
  .object({
    ids: z.array(z.string().uuid()).describe("申请ID列表"),
    status: z.string().describe("目标状态"),
  })
  .openapi("BatchUpdateStatus", { description: "批量更新状态请求" });

export const AttachmentSchema = z
  .object({
    id: z.string().uuid().describe("附件ID"),
    applicationId: z.string().uuid().describe("申请ID"),
    fileName: z.string().describe("文件名"),
    fileType: z.string().describe("文件类型"),
    fileSize: z.number().describe("文件大小"),
    fileUrl: z.string().describe("文件URL"),
    category: z.string().describe("分类"),
    uploadedBy: z.string().uuid().optional().describe("上传人ID"),
    createdAt: z.date().describe("创建时间"),
  })
  .openapi("Attachment", { description: "申请附件" });

export const AddAttachmentSchema = z
  .object({
    fileName: z.string().describe("文件名"),
    fileType: z.string().describe("文件类型"),
    fileSize: z.number().describe("文件大小"),
    category: z.string().describe("分类"),
    fileUrl: z.string().describe("文件URL"),
  })
  .openapi("AddAttachment", { description: "添加附件请求" });

export const RiskTagSchema = z
  .object({
    id: z.string().uuid().describe("风险标签ID"),
    applicationId: z.string().uuid().describe("申请ID"),
    tagCode: z.string().describe("标签代码"),
    tagName: z.string().describe("标签名称"),
    description: z.string().optional().describe("描述"),
    hitRuleId: z.string().uuid().optional().describe("命中规则ID"),
    createdAt: z.date().describe("创建时间"),
  })
  .openapi("RiskTag", { description: "风险标签" });

export const ScreeningRuleSchema = z
  .object({
    id: z.string().uuid().describe("规则ID"),
    ruleCode: z.string().describe("规则代码"),
    ruleName: z.string().describe("规则名称"),
    ruleType: z.enum(["amount", "frequency", "duplicate", "blacklist", "custom"]).describe("规则类型"),
    condition: z.string().describe("条件"),
    riskLevel: z.enum(["low", "medium", "high"]).describe("风险等级"),
    priorityScore: z.number().describe("优先级分数"),
    isEnabled: z.boolean().describe("是否启用"),
    createdAt: z.date().describe("创建时间"),
  })
  .openapi("ScreeningRule", { description: "初筛规则" });

export const ReviewRecordSchema = z
  .object({
    id: z.string().uuid().describe("记录ID"),
    applicationId: z.string().uuid().describe("申请ID"),
    reviewerId: z.string().uuid().describe("审核员ID"),
    reviewerName: z.string().describe("审核员姓名"),
    action: z.enum(["claim", "release", "approve", "reject", "return", "comment"]).describe("操作类型"),
    opinion: z.string().optional().describe("审核意见"),
    fromStatus: z.string().optional().describe("原状态"),
    toStatus: z.string().optional().describe("目标状态"),
    createdAt: z.date().describe("创建时间"),
  })
  .openapi("ReviewRecord", { description: "审核记录" });

export const ReviewActionSchema = z
  .object({
    opinion: z.string().optional().describe("审核意见"),
  })
  .openapi("ReviewAction", { description: "审核操作请求" });

export const AuditLogSchema = z
  .object({
    id: z.string().uuid().describe("日志ID"),
    userId: z.string().uuid().optional().describe("用户ID"),
    userName: z.string().optional().describe("用户名"),
    action: z.string().describe("操作"),
    resourceType: z.string().describe("资源类型"),
    resourceId: z.string().uuid().optional().describe("资源ID"),
    ipAddress: z.string().optional().describe("IP地址"),
    userAgent: z.string().optional().describe("用户代理"),
    details: z.string().optional().describe("详情"),
    createdAt: z.date().describe("创建时间"),
  })
  .openapi("AuditLog", { description: "审计日志" });

export const StatisticsSchema = z
  .object({
    totalApplications: z.number().describe("总申请数"),
    approvedCount: z.number().describe("通过数"),
    rejectedCount: z.number().describe("拒绝数"),
    reviewingCount: z.number().describe("审核中数"),
    pendingCount: z.number().describe("待处理数"),
    approvalRate: z.string().describe("通过率"),
    totalApprovedAmount: z.number().describe("通过总金额"),
  })
  .openapi("Statistics", { description: "统计数据" });

export const LoginSchema = z
  .object({
    username: z.string().describe("用户名"),
    password: z.string().describe("密码"),
  })
  .openapi("Login", { description: "登录请求" });

export const AuthResponseSchema = z
  .object({
    token: z.string().describe("JWT令牌"),
    user: z.object({
      id: z.string().uuid().describe("用户ID"),
      username: z.string().describe("用户名"),
      name: z.string().describe("姓名"),
      role: z.enum(["applicant", "reviewer", "admin"]).describe("角色"),
      department: z.string().optional().describe("部门"),
    }),
  })
  .openapi("AuthResponse", { description: "登录响应" });

export const PaginatedResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z
    .object({
      data: z.array(dataSchema),
      pagination: z.object({
        page: z.number().describe("当前页"),
        pageSize: z.number().describe("每页大小"),
        total: z.number().describe("总数"),
        totalPages: z.number().describe("总页数"),
      }),
    })
    .openapi("PaginatedResponse", { description: "分页响应" });

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z
    .object({
      success: z.boolean().describe("是否成功"),
      data: dataSchema.optional(),
      message: z.string().optional().describe("消息"),
    })
    .openapi("ApiResponse", { description: "API响应" });

export const ErrorResponseSchema = z
  .object({
    success: z.literal(false),
    error: z.object({
      code: z.string().describe("错误码"),
      message: z.string().describe("错误消息"),
      details: z.any().optional().describe("详情"),
    }),
  })
  .openapi("ErrorResponse", { description: "错误响应" });
