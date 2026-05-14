import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { templateRenderer } from '../utils/template';
import { NotificationStatus, NotificationChannel, RetryStrategy, Role } from '@prisma/client';
import { DateTime } from 'luxon';

export default async function notificationRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, status, patientId, templateId, channel, scheduledFrom, scheduledTo } = request.query as any;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (patientId) {
      where.patientId = patientId;
    }

    if (templateId) {
      where.templateId = templateId;
    }

    if (channel) {
      where.channel = channel;
    }

    if (scheduledFrom && scheduledTo) {
      where.scheduledAt = {
        gte: new Date(scheduledFrom),
        lte: new Date(scheduledTo),
      };
    }

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: { patient: true, template: true, receipts: true },
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
    ]);

    return {
      success: true,
      data: {
        notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  });

  fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const notification = await prisma.notification.findUnique({
      where: { id: request.params.id },
      include: { patient: true, template: true, receipts: true, retries: true },
    });

    if (!notification) {
      throw createError(ErrorCode.NOTIFICATION_NOT_FOUND, '通知不存在');
    }

    return {
      success: true,
      data: { notification },
    };
  });

  fastify.post<{
    Body: {
      idempotencyKey?: string;
      patientId: string;
      templateId?: string;
      followUpId?: string;
      channel: NotificationChannel;
      content?: string;
      variables?: any;
      scheduledAt?: string;
      maxRetries?: number;
      retryStrategy?: RetryStrategy;
    };
  }>('/', async (request, reply) => {
    const { idempotencyKey, patientId, templateId, followUpId, channel, content, variables, scheduledAt, maxRetries, retryStrategy } = request.body;

    if (idempotencyKey) {
      const existing = await prisma.notification.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        throw createError(ErrorCode.NOTIFICATION_DUPLICATE_IDEMPOTENCY, '幂等键重复，此通知已创建');
      }
    }

    const patient = await prisma.patient.findUnique({
      where: { id: patientId, deletedAt: null },
    });
    if (!patient) {
      throw createError(ErrorCode.PATIENT_NOT_FOUND, '患者不存在');
    }

    let finalContent = content;
    let renderedContent = null;

    if (templateId) {
      const template = await prisma.notificationTemplate.findUnique({
        where: { id: templateId },
      });
      if (!template) {
        throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
      }
      finalContent = template.content;

      const context = {
        patient: {
          name: patient.name,
          phone: patient.phone,
          patientNo: patient.patientNo,
        },
        ...variables,
      };
      renderedContent = templateRenderer.render(finalContent, context);
    }

    const now = new Date();
    const status = scheduledAt && new Date(scheduledAt) > now
      ? NotificationStatus.SCHEDULED
      : NotificationStatus.PENDING;

    const silentRules = await prisma.silentRule.findMany({
      where: {
        isActive: true,
        OR: [
          { patientId },
          { phone: patient.phone },
          { patientId: null, phone: null },
        ],
      },
    });

    const currentTime = DateTime.now().setZone('Asia/Shanghai');
    const currentTimeStr = currentTime.toFormat('HH:mm');

    for (const rule of silentRules) {
      if (currentTimeStr >= rule.startTime && currentTimeStr <= rule.endTime) {
        return {
          success: true,
          data: {
            inSilentPeriod: true,
            silentRule: rule,
            message: '当前处于静默期，通知已暂存',
          },
        };
      }
    }

    const notification = await prisma.notification.create({
      data: {
        idempotencyKey,
        patientId,
        templateId,
        followUpId,
        channel,
        content: finalContent || '',
        renderedContent,
        variables,
        status,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        maxRetries: maxRetries || 3,
        retryStrategy: retryStrategy || RetryStrategy.EXPONENTIAL,
        sentBy: request.user.id,
      },
    });

    return {
      success: true,
      data: { notification },
    };
  });

  fastify.post<{
    Body: {
      patientIds: string[];
      templateId: string;
      channel: NotificationChannel;
      scheduledAt?: string;
      variables?: any;
    };
  }>('/batch', async (request, reply) => {
    const { patientIds, templateId, channel, scheduledAt, variables } = request.body;

    const template = await prisma.notificationTemplate.findUnique({
      where: { id: templateId },
    });
    if (!template) {
      throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
    }

    const patients = await prisma.patient.findMany({
      where: { id: { in: patientIds }, deletedAt: null },
    });

    const now = new Date();
    const status = scheduledAt && new Date(scheduledAt) > now
      ? NotificationStatus.SCHEDULED
      : NotificationStatus.PENDING;

    const notifications = await prisma.$transaction(
      patients.map((patient) => {
        const context = {
          patient: {
            name: patient.name,
            phone: patient.phone,
            patientNo: patient.patientNo,
          },
          ...variables,
        };
        const renderedContent = templateRenderer.render(template.content, context);

        return prisma.notification.create({
          data: {
            patientId: patient.id,
            templateId,
            channel,
            content: template.content,
            renderedContent,
            variables,
            status,
            scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
            sentBy: request.user.id,
          },
        });
      })
    );

    return {
      success: true,
      data: {
        created: notifications.length,
        notifications,
      },
    };
  });

  fastify.post<{
    Params: { id: string };
  }>('/:id/send', async (request, reply) => {
    const notification = await prisma.notification.findUnique({
      where: { id: request.params.id },
    });

    if (!notification) {
      throw createError(ErrorCode.NOTIFICATION_NOT_FOUND, '通知不存在');
    }

    if (notification.status === NotificationStatus.SENT || notification.status === NotificationStatus.DELIVERED) {
      throw createError(ErrorCode.NOTIFICATION_ALREADY_SENT, '通知已发送');
    }

    const updated = await prisma.notification.update({
      where: { id: request.params.id },
      data: {
        status: NotificationStatus.SENDING,
      },
    });

    setTimeout(async () => {
      try {
        await prisma.notification.update({
          where: { id: request.params.id },
          data: {
            status: NotificationStatus.SENT,
            sentAt: new Date(),
          },
        });

        await prisma.notificationReceipt.create({
          data: {
            notificationId: request.params.id,
            status: 'SENT',
            receivedAt: new Date(),
          },
        });
      } catch (error) {
        console.error('发送通知失败:', error);
      }
    }, 1000);

    return {
      success: true,
      data: { notification: updated },
    };
  });

  fastify.post<{
    Params: { id: string };
    Body: {
      reason?: string;
    };
  }>('/:id/recall', async (request, reply) => {
    const { reason } = request.body;

    const notification = await prisma.notification.findUnique({
      where: { id: request.params.id },
    });

    if (!notification) {
      throw createError(ErrorCode.NOTIFICATION_NOT_FOUND, '通知不存在');
    }

    if (notification.status === NotificationStatus.SENT ||
        notification.status === NotificationStatus.DELIVERED ||
        notification.status === NotificationStatus.RECALLED) {
      throw createError(ErrorCode.NOTIFICATION_CANNOT_RECALL, '通知无法撤回');
    }

    const updated = await prisma.notification.update({
      where: { id: request.params.id },
      data: {
        status: NotificationStatus.RECALLED,
        recalledAt: new Date(),
        recallReason: reason,
      },
    });

    return {
      success: true,
      data: { notification: updated },
    };
  });

  fastify.post<{
    Params: { id: string };
  }>('/:id/retry', async (request, reply) => {
    const notification = await prisma.notification.findUnique({
      where: { id: request.params.id },
    });

    if (!notification) {
      throw createError(ErrorCode.NOTIFICATION_NOT_FOUND, '通知不存在');
    }

    if (notification.retryCount >= notification.maxRetries) {
      throw createError(ErrorCode.NOTIFICATION_RETRY_EXHAUSTED, '重试次数已用尽');
    }

    const retry = await prisma.notificationRetry.create({
      data: {
        notificationId: request.params.id,
        attempt: notification.retryCount + 1,
        status: 'PENDING',
        retriedAt: new Date(),
      },
    });

    const updated = await prisma.notification.update({
      where: { id: request.params.id },
      data: {
        retryCount: { increment: 1 },
        status: NotificationStatus.PENDING,
      },
    });

    return {
      success: true,
      data: { notification: updated, retry },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    await prisma.notification.delete({
      where: { id: request.params.id },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });
}
