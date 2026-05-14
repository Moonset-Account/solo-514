import { Router, Request, Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate, requireRole } from '../middlewares/auth';
import { logAuditFromRequest } from '../utils/auditLogger';

const router = Router();

router.use(authenticate);

router.post('/', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const {
      name,
      description,
      subjectId,
      channel,
      startDate,
      endDate,
      startTime,
      endTime,
      daysOfWeek,
      reason,
    } = req.body;

    const silenceRule = await prisma.silenceRule.create({
      data: {
        name,
        description,
        subjectId,
        channel,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        startTime,
        endTime,
        daysOfWeek: daysOfWeek ? JSON.stringify(daysOfWeek) : null,
        isActive: true,
        reason,
      },
      include: { subject: true },
    });

    await logAuditFromRequest(req, 'CREATE', 'SilenceRule', {
      resourceId: silenceRule.id,
      newValue: silenceRule,
    });

    return sendSuccess(res, silenceRule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      subjectId,
      channel,
      isActive,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (subjectId) where.subjectId = String(subjectId);
    if (channel) where.channel = String(channel);
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const [list, total] = await Promise.all([
      prisma.silenceRule.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { subject: true },
      }),
      prisma.silenceRule.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const silenceRule = await prisma.silenceRule.findUnique({
      where: { id: req.params.id },
      include: { subject: true },
    });

    if (!silenceRule) {
      return sendError(res, ErrorCodes.SILENCE_RULE_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, silenceRule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.patch('/:id/status', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const silenceRule = await prisma.silenceRule.update({
      where: { id },
      data: { isActive },
    });

    await logAuditFromRequest(req, 'UPDATE_STATUS', 'SilenceRule', {
      resourceId: id,
      newValue: { isActive },
    });

    return sendSuccess(res, silenceRule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.silenceRule.delete({ where: { id } });

    await logAuditFromRequest(req, 'DELETE', 'SilenceRule', {
      resourceId: id,
    });

    return sendSuccess(res, null);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.post('/frequency', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { name, channel, maxPerDay, maxPerHour, minIntervalMinutes } = req.body;

    const frequencyRule = await prisma.frequencyControl.create({
      data: {
        name,
        channel,
        maxPerDay: maxPerDay || 5,
        maxPerHour: maxPerHour || 2,
        minIntervalMinutes: minIntervalMinutes || 5,
        isActive: true,
      },
    });

    await logAuditFromRequest(req, 'CREATE', 'FrequencyControl', {
      resourceId: frequencyRule.id,
      newValue: frequencyRule,
    });

    return sendSuccess(res, frequencyRule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/frequency/list', async (req: Request, res: Response) => {
  try {
    const { channel, isActive } = req.query;

    const where: any = {};

    if (channel) where.channel = String(channel);
    if (isActive !== undefined) where.isActive = isActive === 'true';

    const list = await prisma.frequencyControl.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return sendSuccess(res, list);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.patch('/frequency/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const frequencyRule = await prisma.frequencyControl.update({
      where: { id },
      data: req.body,
    });

    await logAuditFromRequest(req, 'UPDATE', 'FrequencyControl', {
      resourceId: id,
      newValue: req.body,
    });

    return sendSuccess(res, frequencyRule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
