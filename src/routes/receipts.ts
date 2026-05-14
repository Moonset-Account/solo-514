import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';

export default async function receiptRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, notificationId, status } = request.query as any;

    const where: any = {};

    if (notificationId) {
      where.notificationId = notificationId;
    }

    if (status) {
      where.status = status;
    }

    const [receipts, total] = await Promise.all([
      prisma.notificationReceipt.findMany({
        where,
        include: { notification: true },
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notificationReceipt.count({ where }),
    ]);

    return {
      success: true,
      data: {
        receipts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  });

  fastify.post<{
    Body: {
      notificationId: string;
      externalId?: string;
      status: string;
      detail?: any;
    };
  }>('/', async (request, reply) => {
    const { notificationId, externalId, status, detail } = request.body;

    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      throw createError(ErrorCode.NOTIFICATION_NOT_FOUND, '通知不存在');
    }

    const receipt = await prisma.notificationReceipt.create({
      data: {
        notificationId,
        externalId,
        status,
        detail,
        receivedAt: new Date(),
      },
    });

    if (status === 'DELIVERED') {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      });
    } else if (status === 'FAILED') {
      await prisma.notification.update({
        where: { id: notificationId },
        data: { status: 'FAILED', failedAt: new Date() },
      });
    }

    return {
      success: true,
      data: { receipt },
    };
  });

  fastify.post('/webhook', async (request, reply) => {
    const { notifications } = request.body as any;

    if (!Array.isArray(notifications)) {
      return {
        success: false,
        error: '无效的请求格式',
      };
    }

    const results = await prisma.$transaction(
      notifications.map((n: any) =>
        prisma.notificationReceipt.create({
          data: {
            notificationId: n.notificationId,
            externalId: n.externalId,
            status: n.status,
            detail: n.detail,
            receivedAt: new Date(),
          },
        })
      )
    );

    return {
      success: true,
      data: { processed: results.length },
    };
  });
}
