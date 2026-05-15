import { z } from 'zod';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { ScreeningService } from '../services/screening.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { ErrorCode } from '../types/index.js';
import { authMiddleware, getCurrentUser, requireRole } from '../middleware/auth.js';

const router = new OpenAPIHono();
router.use('*', authMiddleware);

const EvaluateSchema = z.object({
  applicationId: z.string(),
});

const CreateRuleSchema = z.object({
  ruleName: z.string().min(1, '规则名称不能为空'),
  ruleDescription: z.string().min(1, '规则描述不能为空'),
  ruleType: z.string().min(1, '规则类型不能为空'),
  condition: z.object({
    field: z.string(),
    operator: z.enum(['contains', 'equals', 'startsWith', 'endsWith']),
    value: z.string(),
  }),
  action: z.object({
    riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
    priority: z.number(),
    tag: z.string(),
  }),
  priority: z.number().optional(),
});

const evaluateRoute = createRoute({
  method: 'post',
  path: '/evaluate',
  summary: '执行规则初筛',
  description: '对申请执行规则初筛，标记风险标签和优先级',
  request: {
    body: { content: { 'application/json': { schema: EvaluateSchema } } },
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '初筛完成' },
    404: { description: '申请不存在' },
  },
});

router.use('/evaluate', requireRole('ADMIN', 'REVIEWER'));
router.openapi(evaluateRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await ScreeningService.evaluateApplication(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '申请不存在'), 404);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '初筛失败', error), 500);
  }
});

const getTagsRoute = createRoute({
  method: 'get',
  path: '/{applicationId}/tags',
  summary: '获取风险标签',
  description: '获取指定申请的风险标签列表',
  request: {
    params: z.object({ applicationId: z.string() }),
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

router.openapi(getTagsRoute, async (c) => {
  try {
    const applicationId = c.req.param('applicationId');
    const tags = await ScreeningService.getRiskTags(applicationId);
    return c.json(successResponse(tags));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询失败', error), 500);
  }
});

const createRuleRoute = createRoute({
  method: 'post',
  path: '/rules',
  summary: '创建筛选规则',
  description: '管理员创建新的筛选规则',
  request: {
    body: { content: { 'application/json': { schema: CreateRuleSchema } } },
    headers: z.object({
      'x-user-id': z.string(),
      'x-user-name': z.string(),
      'x-user-role': z.string(),
    }),
  },
  responses: {
    200: { description: '创建成功' },
  },
});

router.use('/rules', requireRole('ADMIN'));
router.openapi(createRuleRoute, async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const ruleId = await ScreeningService.createRule({
      ...body,
      userId: user.id,
      userName: user.name,
    });

    return c.json(successResponse({ ruleId }));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '创建规则失败', error), 500);
  }
});

const listRulesRoute = createRoute({
  method: 'get',
  path: '/rules',
  summary: '获取规则列表',
  request: {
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

router.openapi(listRulesRoute, async (c) => {
  try {
    const rules = await ScreeningService.listRules();
    return c.json(successResponse(rules));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询规则失败', error), 500);
  }
});

export default router;
