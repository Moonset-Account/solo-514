import { Router, Request, Response } from 'express';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate } from '../middlewares/auth';
import { logAuditFromRequest } from '../utils/auditLogger';

const router = Router();

router.use(authenticate);

router.post('/', async (req: Request, res: Response) => {
  try {
    const { notificationId, subjectId, receiptType, rawData, errorMessage, metadata } = req.body;

    if (!notificationId || !subjectId) {
      return sendError(res, ErrorCodes.PARAM_ERROR, 'notificationId and subjectId are required');
    }

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      return sendError(res, ErrorCodes.NOTIFICATION_NOT_FOUND, undefined, 404);
    }

    const finalReceiptType = receiptType || 'DELIVERY';
    const receipt = await prisma.receipt.create({
      data: {
        notificationId,
        subjectId,
        receiptType: finalReceiptType,
        status: 'SUCCESS',
        rawData: rawData ? JSON.stringify(rawData) : null,
        errorMessage,
        metadata: metadata ? JSON.stringify(metadata) : null,
        receivedAt: new Date(),
      },
    });

    if (finalReceiptType === 'DELIVERY') {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { deliveredAt: new Date(), status: 'DELIVERED' },
      });
    } else if (finalReceiptType === 'READ') {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { readAt: new Date(), status: 'READ' },
      });
    } else if (finalReceiptType === 'BOUNCE' || finalReceiptType === 'COMPLAINT') {
      await prisma.notification.update({
        where: { id: notificationId },
        data: {
          failedAt: new Date(),
          status: 'FAILED',
          failureReason: errorMessage || finalReceiptType,
        },
      });
    }

    await logAuditFromRequest(req, 'CREATE', 'Receipt', {
      resourceId: receipt.id,
      newValue: receipt,
    });

    return sendSuccess(res, receipt);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      notificationId,
      subjectId,
      receiptType,
      status,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (notificationId) where.notificationId = String(notificationId);
    if (subjectId) where.subjectId = String(subjectId);
    if (receiptType) where.receiptType = String(receiptType);
    if (status) where.status = String(status);

    const [list, total] = await Promise.all([
      prisma.receipt.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { receivedAt: 'desc' },
        include: {
          notification: true,
          subject: true,
        },
      }),
      prisma.receipt.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const receipt = await prisma.receipt.findUnique({
      where: { id: req.params.id },
      include: {
        notification: true,
        subject: true,
      },
    });

    if (!receipt) {
      return sendError(res, ErrorCodes.RECEIPT_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, receipt);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
