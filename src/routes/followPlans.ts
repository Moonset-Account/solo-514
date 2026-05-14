import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate, requireRole } from '../middlewares/auth';
import { logAuditFromRequest } from '../utils/auditLogger';

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * /api/follow-plans:
 *   post:
 *     summary: 创建跟进计划
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.post('/', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { subjectId, timeWindowStart, timeWindowEnd, ...data } = req.body;

    if (new Date(timeWindowStart) >= new Date(timeWindowEnd)) {
      return sendError(res, ErrorCodes.FOLLOW_PLAN_INVALID_TIME_WINDOW);
    }

    const followPlan = await prisma.followPlan.create({
      data: {
        ...data,
        subjectId,
        timeWindowStart: new Date(timeWindowStart),
        timeWindowEnd: new Date(timeWindowEnd),
      },
      include: { subject: true },
    });

    await logAuditFromRequest(req, 'CREATE', 'FollowPlan', {
      resourceId: followPlan.id,
      newValue: followPlan,
    });

    return sendSuccess(res, followPlan);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/follow-plans:
 *   get:
 *     summary: 查询跟进计划列表
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      subjectId,
      status,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (subjectId) {
      where.subjectId = String(subjectId);
    }
    if (status) {
      where.status = String(status);
    }

    const [list, total] = await Promise.all([
      prisma.followPlan.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          subject: true,
          schedules: { include: { template: true } },
        },
      }),
      prisma.followPlan.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/follow-plans/{id}:
 *   get:
 *     summary: 获取跟进计划详情
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const followPlan = await prisma.followPlan.findUnique({
      where: { id: req.params.id },
      include: {
        subject: true,
        schedules: { include: { template: true, notifications: true } },
      },
    });

    if (!followPlan) {
      return sendError(res, ErrorCodes.FOLLOW_PLAN_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, followPlan);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/follow-plans/{id}:
 *   put:
 *     summary: 更新跟进计划
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.put('/:id', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { timeWindowStart, timeWindowEnd, ...data } = req.body;

    const oldPlan = await prisma.followPlan.findUnique({ where: { id } });
    if (!oldPlan) {
      return sendError(res, ErrorCodes.FOLLOW_PLAN_NOT_FOUND, undefined, 404);
    }

    const updateData: any = { ...data };
    if (timeWindowStart) updateData.timeWindowStart = new Date(timeWindowStart);
    if (timeWindowEnd) updateData.timeWindowEnd = new Date(timeWindowEnd);

    const followPlan = await prisma.followPlan.update({
      where: { id },
      data: updateData,
    });

    await logAuditFromRequest(req, 'UPDATE', 'FollowPlan', {
      resourceId: followPlan.id,
      oldValue: oldPlan,
      newValue: followPlan,
    });

    return sendSuccess(res, followPlan);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/follow-plans/{id}/status:
 *   patch:
 *     summary: 更新跟进计划状态
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.patch('/:id/status', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const oldPlan = await prisma.followPlan.findUnique({ where: { id } });
    if (!oldPlan) {
      return sendError(res, ErrorCodes.FOLLOW_PLAN_NOT_FOUND, undefined, 404);
    }

    const followPlan = await prisma.followPlan.update({
      where: { id },
      data: { status },
    });

    await logAuditFromRequest(req, 'UPDATE_STATUS', 'FollowPlan', {
      resourceId: followPlan.id,
      oldValue: { status: oldPlan.status },
      newValue: { status },
    });

    return sendSuccess(res, followPlan);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/follow-plans/{id}:
 *   delete:
 *     summary: 删除跟进计划
 *     tags: [跟进计划]
 *     security:
 *       - BearerAuth: []
 */
router.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const followPlan = await prisma.followPlan.findUnique({ where: { id } });
    if (!followPlan) {
      return sendError(res, ErrorCodes.FOLLOW_PLAN_NOT_FOUND, undefined, 404);
    }

    await prisma.followPlan.delete({ where: { id } });

    await logAuditFromRequest(req, 'DELETE', 'FollowPlan', {
      resourceId: id,
      oldValue: followPlan,
    });

    return sendSuccess(res, null);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
