import { z } from 'zod';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { ReviewService } from '../services/review.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { ErrorCode } from '../types/index.js';
import { authMiddleware, getCurrentUser, requireRole } from '../middleware/auth.js';

const router = new OpenAPIHono();
router.use('*', authMiddleware);

const HeadersSchema = z.object({
  'x-user-id': z.string(),
  'x-user-name': z.string(),
  'x-user-role': z.string(),
});

const reviewActionSchema = z.object({
  applicationId: z.string(),
  comment: z.string().optional(),
});

const rejectSchema = z.object({
  applicationId: z.string(),
  reason: z.string().min(1, '驳回理由不能为空'),
});

const requestInfoSchema = z.object({
  applicationId: z.string(),
  request: z.string().min(1, '补正要求不能为空'),
});

const addCommentSchema = z.object({
  applicationId: z.string(),
  commentType: z.enum(['REQUEST_INFO', 'REJECTION', 'APPROVAL', 'NOTE', 'CORRECTION']),
  content: z.string().min(1, '内容不能为空'),
  parentId: z.string().optional(),
});

const replyCommentSchema = z.object({
  parentId: z.string(),
  content: z.string().min(1, '回复内容不能为空'),
});

const approveRoute = createRoute({
  method: 'post',
  path: '/approve',
  summary: '审核通过',
  description: '审核通过申请，状态变更为 APPROVED',
  request: {
    body: { content: { 'application/json': { schema: reviewActionSchema } } },
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '审核通过成功' },
    404: { description: '申请不存在' },
    400: { description: '状态不允许此操作' },
  },
});

router.use('/approve', requireRole('ADMIN', 'REVIEWER'));
router.openapi(approveRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await ReviewService.approve(
      body.applicationId,
      user.id,
      user.name,
      body.comment
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    if (error instanceof Error && error.message === ErrorCode.INVALID_STATUS_TRANSITION) {
      return c.json(errorResponse(ErrorCode.INVALID_STATUS_TRANSITION, '状态不允许此操作'), 400);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '审核失败', error), 500);
  }
});

const rejectRoute = createRoute({
  method: 'post',
  path: '/reject',
  summary: '驳回申请',
  description: '驳回申请，状态变更为 REJECTED',
  request: {
    body: { content: { 'application/json': { schema: rejectSchema } } },
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '驳回成功' },
    404: { description: '申请不存在' },
    400: { description: '状态不允许此操作' },
  },
});

router.use('/reject', requireRole('ADMIN', 'REVIEWER'));
router.openapi(rejectRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await ReviewService.reject(
      body.applicationId,
      user.id,
      user.name,
      body.reason
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    if (error instanceof Error && error.message === ErrorCode.INVALID_STATUS_TRANSITION) {
      return c.json(errorResponse(ErrorCode.INVALID_STATUS_TRANSITION, '状态不允许此操作'), 400);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '驳回失败', error), 500);
  }
});

const requestInfoRoute = createRoute({
  method: 'post',
  path: '/request-info',
  summary: '要求补正',
  description: '要求申请人补充资料',
  request: {
    body: { content: { 'application/json': { schema: requestInfoSchema } } },
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '发送补正要求成功' },
    404: { description: '申请不存在' },
  },
});

router.use('/request-info', requireRole('ADMIN', 'REVIEWER'));
router.openapi(requestInfoRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await ReviewService.requestInformation(
      body.applicationId,
      user.id,
      user.name,
      body.request
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '发送补正要求失败', error), 500);
  }
});

const addCommentRoute = createRoute({
  method: 'post',
  path: '/comments',
  summary: '添加审核意见',
  request: {
    body: { content: { 'application/json': { schema: addCommentSchema } } },
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '添加意见成功' },
  },
});

router.use('/comments', requireRole('ADMIN', 'REVIEWER', 'APPLICANT'));
router.openapi(addCommentRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const commentId = await ReviewService.addComment(
      body.applicationId,
      user.id,
      user.name,
      body
    );

    return c.json(successResponse({ commentId }));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '添加意见失败', error), 500);
  }
});

const getCommentsRoute = createRoute({
  method: 'get',
  path: '/applications/{applicationId}/comments',
  summary: '获取审核意见列表',
  request: {
    params: z.object({ applicationId: z.string() }),
    query: z.object({ parentId: z.string().optional() }),
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '查询成功' },
  },
});

router.openapi(getCommentsRoute, async (c) => {
  try {
    const applicationId = c.req.param('applicationId');
    const parentId = c.req.query('parentId');

    const comments = await ReviewService.getComments(applicationId, parentId);
    return c.json(successResponse(comments));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询意见失败', error), 500);
  }
});

const closeCommentRoute = createRoute({
  method: 'post',
  path: '/comments/{commentId}/close',
  summary: '关闭意见',
  request: {
    params: z.object({ commentId: z.string() }),
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '关闭成功' },
    404: { description: '意见不存在' },
  },
});

router.use('/comments/*/close', requireRole('ADMIN', 'REVIEWER'));
router.openapi(closeCommentRoute, async (c) => {
  try {
    const commentId = c.req.param('commentId');
    const user = getCurrentUser(c);

    await ReviewService.closeComment(commentId, user.id, user.name);
    return c.json(successResponse({ success: true }));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '意见不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '关闭意见失败', error), 500);
  }
});

const replyCommentRoute = createRoute({
  method: 'post',
  path: '/comments/reply',
  summary: '回复意见',
  request: {
    body: { content: { 'application/json': { schema: replyCommentSchema } } },
    headers: HeadersSchema,
  },
  responses: {
    200: { description: '回复成功' },
    404: { description: '父意见不存在' },
  },
});

router.use('/comments/reply', requireRole('ADMIN', 'REVIEWER', 'APPLICANT'));
router.openapi(replyCommentRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const replyId = await ReviewService.replyToComment(
      body.parentId,
      user.id,
      user.name,
      body.content
    );

    return c.json(successResponse({ replyId }));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '父意见不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '回复意见失败', error), 500);
  }
});

export default router;
