import { Router, Request, Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate, requireRole } from '../middlewares/auth';
import { renderTemplate, TemplateVariable } from '../utils/templateRenderer';
import { checkFrequency } from '../utils/frequencyChecker';
import { checkSilence } from '../utils/silenceChecker';
import { logAuditFromRequest } from '../utils/auditLogger';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

router.use(authenticate);

function parseTemplateVariables(variablesStr: string): Record<string, TemplateVariable> {
  try {
    return JSON.parse(variablesStr);
  } catch (e) {
    return {};
  }
}

async function sendNotificationInternal(
  subjectId: string,
  templateId: string,
  scheduleId: string | null,
  idempotencyKey: string,
  isManual: boolean = false
) {
  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject) {
    throw new Error(`Subject not found: ${subjectId}`);
  }

  const template = await prisma.notificationTemplate.findUnique({ where: { id: templateId } });
  if (!template) {
    throw new Error(`Template not found: ${templateId}`);
  }

  const frequencyResult = await checkFrequency(subjectId, template.channel);
  if (!frequencyResult.allowed) {
    throw new Error(`Frequency exceeded: ${frequencyResult.reason}`);
  }

  const silenceResult = await checkSilence(subjectId, template.channel);
  if (silenceResult.isSilenced) {
    throw new Error(`Silenced: ${silenceResult.reason}`);
  }

  const variables = {
    name: subject.name,
    phone: subject.phone,
    reportNumber: subject.reportNumber || '',
    hospital: subject.hospital || '',
    deadlineDate: new Date().toLocaleDateString(),
    reportDate: subject.reportDate?.toLocaleDateString() || '',
  };

  const templateVariables = parseTemplateVariables(template.variables);

  const renderResult = renderTemplate(
    template.content,
    template.subject,
    variables,
    templateVariables
  );

  if (!renderResult.success) {
    throw new Error(`Template render failed: ${JSON.stringify(renderResult.errors)}`);
  }

  let recipient = subject.phone;
  if (template.channel === 'EMAIL') {
    recipient = subject.email || subject.phone;
  }

  const notification = await prisma.notification.create({
    data: {
      idempotencyKey,
      subjectId,
      templateId,
      scheduleId,
      channel: template.channel,
      renderedContent: renderResult.content!,
      renderedSubject: renderResult.subject,
      recipient,
      status: 'PENDING',
      isManual,
    },
  });

  await prisma.notification.update({
    where: { id: notification.id },
    data: { status: 'SENDING' },
  });

  await new Promise(resolve => setTimeout(resolve, 100));

  await prisma.notification.update({
    where: { id: notification.id },
    data: {
      status: 'SENT',
      sentAt: new Date(),
    },
  });

  return notification;
}

router.post('/send', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { subjectId, templateId, idempotencyKey } = req.body;

    if (!subjectId || !templateId) {
      return sendError(res, ErrorCodes.PARAM_ERROR, 'subjectId and templateId are required');
    }

    const finalIdempotencyKey = idempotencyKey || `notif-${subjectId}-${templateId}-${Date.now()}`;

    const existing = await prisma.notification.findUnique({
      where: { idempotencyKey: finalIdempotencyKey },
    });

    if (existing) {
      return sendSuccess(res, existing, 'Duplicate request, returning existing notification');
    }

    const notification = await sendNotificationInternal(
      subjectId,
      templateId,
      null,
      finalIdempotencyKey,
      true
    );

    await logAuditFromRequest(req, 'SEND', 'Notification', {
      resourceId: notification.id,
      newValue: notification,
    });

    return sendSuccess(res, notification);
  } catch (err: any) {
    if (err.message.includes('Subject not found')) {
      return sendError(res, ErrorCodes.SUBJECT_NOT_FOUND);
    }
    if (err.message.includes('Template not found')) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND);
    }
    if (err.message.includes('Frequency exceeded')) {
      return sendError(res, ErrorCodes.NOTIFICATION_FREQUENCY_EXCEEDED, err.message);
    }
    if (err.message.includes('Silenced')) {
      return sendError(res, ErrorCodes.NOTIFICATION_IN_SILENCE_TIME, err.message);
    }
    return sendSystemError(res, err);
  }
});

router.post('/batch-send', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { subjectIds, templateId } = req.body;

    if (!subjectIds || !templateId || !Array.isArray(subjectIds)) {
      return sendError(res, ErrorCodes.PARAM_ERROR, 'subjectIds array and templateId are required');
    }

    const results = [];
    const errors = [];

    for (const subjectId of subjectIds) {
      try {
        const idempotencyKey = `batch-${subjectId}-${templateId}-${Date.now()}`;
        const notification = await sendNotificationInternal(subjectId, templateId, null, idempotencyKey, true);
        results.push({ subjectId, success: true, notificationId: notification.id });
      } catch (err: any) {
        errors.push({ subjectId, error: err.message });
      }
    }

    await logAuditFromRequest(req, 'BATCH_SEND', 'Notification', {
      newValue: { count: results.length, errors: errors.length },
    });

    return sendSuccess(res, { success: results.length, failed: errors.length, results, errors });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.post('/schedule', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { followPlanId, templateId, sendTime, sendRule, cronExpression, delayMinutes, maxRetries, retryInterval } = req.body;

    if (!followPlanId || !templateId) {
      return sendError(res, ErrorCodes.PARAM_ERROR, 'followPlanId and templateId are required');
    }

    const schedule = await prisma.notificationSchedule.create({
      data: {
        followPlanId,
        templateId,
        sendTime: sendTime ? new Date(sendTime) : new Date(),
        sendRule: sendRule || 'IMMEDIATE',
        cronExpression,
        delayMinutes: delayMinutes || 0,
        maxRetries: maxRetries || 3,
        retryInterval: retryInterval || 60,
        status: 'PENDING',
      },
      include: { followPlan: true, template: true },
    });

    await logAuditFromRequest(req, 'CREATE_SCHEDULE', 'NotificationSchedule', {
      resourceId: schedule.id,
      newValue: schedule,
    });

    return sendSuccess(res, schedule);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.post('/:id/recall', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) {
      return sendError(res, ErrorCodes.NOTIFICATION_NOT_FOUND, undefined, 404);
    }

    if (notification.isRecalled) {
      return sendError(res, ErrorCodes.NOTIFICATION_ALREADY_RECALLED);
    }

    await prisma.notification.update({
      where: { id },
      data: {
        isRecalled: true,
        recalledAt: new Date(),
      },
    });

    await logAuditFromRequest(req, 'RECALL', 'Notification', {
      resourceId: id,
      newValue: { reason },
    });

    return sendSuccess(res, { message: 'Notification recalled successfully' });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      subjectId,
      templateId,
      status,
      channel,
      isRecalled,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (subjectId) where.subjectId = String(subjectId);
    if (templateId) where.templateId = String(templateId);
    if (status) where.status = String(status);
    if (channel) where.channel = String(channel);
    if (isRecalled !== undefined) where.isRecalled = isRecalled === 'true';

    const [list, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          subject: true,
          template: true,
          receipts: true,
        },
      }),
      prisma.notification.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const notification = await prisma.notification.findUnique({
      where: { id: req.params.id },
      include: {
        subject: true,
        template: true,
        schedule: true,
        receipts: true,
      },
    });

    if (!notification) {
      return sendError(res, ErrorCodes.NOTIFICATION_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, notification);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.post('/:id/retry', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) {
      return sendError(res, ErrorCodes.NOTIFICATION_NOT_FOUND, undefined, 404);
    }

    if (notification.status !== 'FAILED') {
      return sendError(res, ErrorCodes.PARAM_ERROR, 'Only failed notifications can be retried');
    }

    const idempotencyKey = `retry-${id}-${Date.now()}`;
    const newNotification = await sendNotificationInternal(
      notification.subjectId,
      notification.templateId,
      notification.scheduleId,
      idempotencyKey,
      true
    );

    await prisma.notification.update({
      where: { id },
      data: { retryCount: { increment: 1 } },
    });

    await logAuditFromRequest(req, 'RETRY', 'Notification', {
      resourceId: newNotification.id,
      newValue: { originalId: id },
    });

    return sendSuccess(res, newNotification);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
