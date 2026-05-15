import { z } from 'zod';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import { ApplicationService } from '../services/application.service.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { createPaginationParams, createPaginatedResponse } from '../utils/pagination.js';
import { ErrorCode } from '../types/index.js';
import { authMiddleware, getCurrentUser, requireRole } from '../middleware/auth.js';

const QueueService = ApplicationService.Queue;

const router = new OpenAPIHono();
router.use('*', authMiddleware);

const claimQueueSchema = z.object({
  applicationId: z.string(),
});

router.post('/claim', zValidator('json', claimQueueSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    const result = await QueueService.claim(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse(result));
  } catch (error) {
    if (error instanceof Error && error.message === ErrorCode.NOT_FOUND) {
      return c.json(errorResponse(ErrorCode.NOT_FOUND, '队列项不存在'), 404);
    }
    if (error instanceof Error && error.message === ErrorCode.QUEUE_ITEM_ALREADY_CLAIMED) {
      return c.json(errorResponse(ErrorCode.QUEUE_ITEM_ALREADY_CLAIMED, '该项目已被他人领取'), 409);
    }
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '领取失败', error), 500);
  }
});

router.post('/release', zValidator('json', claimQueueSchema), async (c) => {
  try {
    const body = c.req.valid('json');
    const user = getCurrentUser(c);

    await QueueService.release(
      body.applicationId,
      user.id,
      user.name
    );

    return c.json(successResponse({ success: true }));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '释放失败', error), 500);
  }
});

router.get('/:queueName', async (c) => {
  try {
    const queueName = c.req.param('queueName');
    const pagination = createPaginationParams(c.req.query());
    const status = c.req.query('status');

    const result = await QueueService.listQueue(queueName, {
      ...pagination,
      status,
    });

    const paginatedResult = createPaginatedResponse(result.data, result.total, pagination);
    return c.json(successResponse(paginatedResult));
  } catch (error) {
    return c.json(errorResponse(ErrorCode.INTERNAL_ERROR, '查询队列失败', error), 500);
  }
});

export default router;
