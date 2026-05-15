import { z } from 'zod';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { ApplicationService } from '../services/application.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { ErrorCode } from '../types/index.js';
import { authMiddleware, getCurrentUser, requireRole } from '../middleware/auth.js';

const router = new OpenAPIHono();
router.use('*', authMiddleware);

const ApplicationSchema = z.object({
  id: z.string(),
  applicationNo: z.string(),
  deviceName: z.string(),
  deviceType: z.string(),
  applicant: z.string(),
  status: z.enum(['DRAFT', 'SUBMITTED', 'SCREENING', 'PENDING_REVIEW', 'UNDER_REVIEW', 'REJECTED', 'APPROVED', 'RE_SUBMITTED']),
  priority: z.number(),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  submittedAt: z.number().nullable(),
  createdAt: z.number(),
});

const AttachmentSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  fileType: z.string(),
  fileSize: z.number(),
  fileUrl: z.string(),
  category: z.string(),
  uploadedAt: z.number(),
});

const StatusHistorySchema = z.object({
  id: z.string(),
  fromStatus: z.string().nullable(),
  toStatus: z.string(),
  changedBy: z.string(),
  changedAt: z.number(),
  reason: z.string().nullable(),
});

const CreateApplicationSchema = z.object({
  deviceName: z.string().min(1, '器械名称不能为空'),
  deviceType: z.string().min(1, '器械类型不能为空'),
  applicant: z.string().min(1, '申请人不能为空'),
  sourceChannel: z.string().min(1, '来源渠道不能为空'),
  idempotencyKey: z.string().optional(),
  attachments: z.array(z.object({
    fileName: z.string(),
    fileType: z.string(),
    fileSize: z.number(),
    fileUrl: z.string(),
    category: z.string(),
  })).optional(),
});

const SubmitApplicationSchema = z.object({
  applicationId: z.string(),
});

const BatchUpdateStatusSchema = z.object({
  applicationIds: z.array(z.string()),
  status: z.enum(['DRAFT', 'SUBMITTED', 'SCREENING', 'PENDING_REVIEW', 'UNDER_REVIEW', 'REJECTED', 'APPROVED', 'RE_SUBMITTED']),
  reason: z.string().optional(),
});

const createApplicationRoute = createRoute({
  method: 'post',
  path: '/',
  summary: '创建申请',
  description: '创建新的医疗器械注册申请',
  request: {
    body: {
      content: { 'application/json': { schema: CreateApplicationSchema } },
    },
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: {
      description: '创建成功',
      content: { 'application/json': { schema: z.object({ success: z.boolean(), data: z.any() }) } },
    },
  },
});

router.openapi(createApplicationRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await ApplicationService.create({
      ...body,
      createdBy: user.id,
      userName: user.name,
    });

    return c.json(successResponse(result));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '创建申请失败', error), 500);
  }
});

const submitApplicationRoute = createRoute({
  method: 'post',
  path: '/submit',
  summary: '提交申请',
  description: '提交申请进入审核流程',
  request: {
    body: {
      content: { 'application/json': { schema: SubmitApplicationSchema } },
    },
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '提交成功' },
    404: { description: '申请不存在' },
  },
});

router.openapi(submitApplicationRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const application = await ApplicationService.submit(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse(application));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '提交失败', error), 500);
  }
});

const listApplicationsRoute = createRoute({
  method: 'get',
  path: '/',
  summary: '查询申请列表',
  description: '分页查询申请列表，支持过滤和搜索',
  request: {
    query: z.object({
      page: z.string().optional(),
      pageSize: z.string().optional(),
      status: z.string().optional(),
      riskLevel: z.string().optional(),
      applicant: z.string().optional(),
      keyword: z.string().optional(),
    }),
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '查询成功' },
  },
});

router.openapi(listApplicationsRoute, async (c) => {
  try {
    const query = c.req.query();
    const page = parseInt(query.page || '1');
    const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize || '10')));

    const result = await ApplicationService.list({
      page,
      pageSize,
      status: query.status as any,
      riskLevel: query.riskLevel,
      applicant: query.applicant,
      keyword: query.keyword,
    });

    return c.json(successResponse(result));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

const getApplicationRoute = createRoute({
  method: 'get',
  path: '/{id}',
  summary: '获取申请详情',
  request: {
    params: z.object({ id: z.string() }),
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '查询成功' },
    404: { description: '申请不存在' },
  },
});

router.openapi(getApplicationRoute, async (c) => {
  try {
    const id = c.req.param('id');
    const application = await ApplicationService.getById(id);

    if (!application) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }

    return c.json(successResponse(application));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

const getAttachmentsRoute = createRoute({
  method: 'get',
  path: '/{id}/attachments',
  summary: '获取申请附件列表',
  request: {
    params: z.object({ id: z.string() }),
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '查询成功' },
  },
});

router.openapi(getAttachmentsRoute, async (c) => {
  try {
    const id = c.req.param('id');
    const attachments = await ApplicationService.getAttachments(id);
    return c.json(successResponse(attachments));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

const getStatusHistoryRoute = createRoute({
  method: 'get',
  path: '/{id}/history',
  summary: '获取状态变更历史',
  request: {
    params: z.object({ id: z.string() }),
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '查询成功' },
  },
});

router.openapi(getStatusHistoryRoute, async (c) => {
  try {
    const id = c.req.param('id');
    const history = await ApplicationService.getStatusHistory(id);
    return c.json(successResponse(history));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

const batchUpdateStatusRoute = createRoute({
  method: 'post',
  path: '/batch-status',
  summary: '批量更新状态',
  description: '管理员批量更新申请状态',
  request: {
    body: {
      content: { 'application/json': { schema: BatchUpdateStatusSchema } },
    },
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '操作成功' },
  },
});

router.use('/batch-status', requireRole('ADMIN', 'REVIEWER'));
router.openapi(batchUpdateStatusRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const results = await ApplicationService.batchUpdateStatus(
      body.applicationIds,
      body.status,
      user.id,
      user.name,
      body.reason
    );

    return c.json(successResponse(results));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '批量更新失败', error), 500);
  }
});

export default router;
