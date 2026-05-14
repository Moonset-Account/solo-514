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
 * /api/subjects:
 *   post:
 *     summary: 创建对象主档
 *     tags: [对象主档]
 *     security:
 *       - BearerAuth: []
 */
router.post('/', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const data = req.body;
    const subject = await prisma.subject.create({ data });

    await logAuditFromRequest(req, 'CREATE', 'Subject', {
      resourceId: subject.id,
      newValue: subject,
    });

    return sendSuccess(res, subject);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return sendError(res, ErrorCodes.SUBJECT_ALREADY_EXISTS);
    }
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/subjects:
 *   get:
 *     summary: 查询对象主档列表（支持筛选）
 *     tags: [对象主档]
 *     security:
 *       - BearerAuth: []
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      name,
      phone,
      reportStatus,
      hospital,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (name) {
      where.name = { contains: String(name) };
    }
    if (phone) {
      where.phone = { contains: String(phone) };
    }
    if (reportStatus) {
      where.reportStatus = String(reportStatus);
    }
    if (hospital) {
      where.hospital = { contains: String(hospital) };
    }

    const [list, total] = await Promise.all([
      prisma.subject.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          followPlans: true,
        },
      }),
      prisma.subject.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/subjects/{id}:
 *   get:
 *     summary: 获取对象主档详情
 *     tags: [对象主档]
 *     security:
 *       - BearerAuth: []
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const subject = await prisma.subject.findUnique({
      where: { id: req.params.id },
      include: {
        followPlans: { include: { schedules: true } },
        notifications: { take: 10, orderBy: { createdAt: 'desc' } },
      },
    });

    if (!subject) {
      return sendError(res, ErrorCodes.SUBJECT_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, subject);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/subjects/{id}:
 *   put:
 *     summary: 更新对象主档
 *     tags: [对象主档]
 *     security:
 *       - BearerAuth: []
 */
router.put('/:id', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const oldSubject = await prisma.subject.findUnique({ where: { id } });
    if (!oldSubject) {
      return sendError(res, ErrorCodes.SUBJECT_NOT_FOUND, undefined, 404);
    }

    const subject = await prisma.subject.update({
      where: { id },
      data,
    });

    await logAuditFromRequest(req, 'UPDATE', 'Subject', {
      resourceId: subject.id,
      oldValue: oldSubject,
      newValue: subject,
    });

    return sendSuccess(res, subject);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/subjects/{id}:
 *   delete:
 *     summary: 删除对象主档
 *     tags: [对象主档]
 *     security:
 *       - BearerAuth: []
 */
router.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const subject = await prisma.subject.findUnique({ where: { id } });
    if (!subject) {
      return sendError(res, ErrorCodes.SUBJECT_NOT_FOUND, undefined, 404);
    }

    await prisma.subject.delete({ where: { id } });

    await logAuditFromRequest(req, 'DELETE', 'Subject', {
      resourceId: id,
      oldValue: subject,
    });

    return sendSuccess(res, null);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
