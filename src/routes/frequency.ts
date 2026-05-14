import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { Role } from '@prisma/client';

export default async function frequencyRoutes(fastify: FastifyInstance) {
  fastify.get('/rules', async (request, reply) => {
    const rules = await prisma.frequencyControl.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: { rules },
    };
  });

  fastify.post('/rules', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const { name, description, scope, limit, period, isActive } = request.body as any;

    const rule = await prisma.frequencyControl.create({
      data: {
        name,
        description,
        scope,
        limit,
        period,
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    return {
      success: true,
      data: { rule },
    };
  });

  fastify.put('/rules/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const { name, description, scope, limit, period, isActive } = request.body as any;

    const existing = await prisma.frequencyControl.findUnique({
      where: { id: (request.params as any).id },
    });

    if (!existing) {
      throw createError(ErrorCode.FREQUENCY_CONTROL_NOT_FOUND, '频控策略不存在');
    }

    const rule = await prisma.frequencyControl.update({
      where: { id: (request.params as any).id },
      data: {
        name,
        description,
        scope,
        limit,
        period,
        isActive,
      },
    });

    return {
      success: true,
      data: { rule },
    };
  });

  fastify.delete('/rules/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    await prisma.frequencyControl.delete({
      where: { id: (request.params as any).id },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });

  fastify.get('/statistics', async (request, reply) => {
    const { startDate, endDate, groupBy = 'channel' } = request.query as any;

    const where: any = {};
    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const notifications = await prisma.notification.findMany({
      where,
      select: {
        channel: true,
        status: true,
        createdAt: true,
        patientId: true,
      },
    });

    const channelStats: any = {};
    const statusStats: any = {};
    let totalCount = 0;
    let successCount = 0;

    notifications.forEach((n) => {
      totalCount++;

      if (!channelStats[n.channel]) {
        channelStats[n.channel] = { total: 0, success: 0, failed: 0 };
      }
      channelStats[n.channel].total++;

      if (!statusStats[n.status]) {
        statusStats[n.status] = 0;
      }
      statusStats[n.status]++;

      if (n.status === 'SENT' || n.status === 'DELIVERED') {
        successCount++;
        channelStats[n.channel].success++;
      } else if (n.status === 'FAILED') {
        channelStats[n.channel].failed++;
      }
    });

    const uniquePatients = new Set(notifications.map((n) => n.patientId));

    return {
      success: true,
      data: {
        summary: {
          total: totalCount,
          success: successCount,
          failed: totalCount - successCount,
          successRate: totalCount > 0 ? (successCount / totalCount).toFixed(2) : 0,
          uniquePatients: uniquePatients.size,
        },
        byChannel: channelStats,
        byStatus: statusStats,
      },
    };
  });

  fastify.get('/statistics/export', async (request, reply) => {
    const { startDate, endDate, format = 'csv' } = request.query as any;

    const where: any = {};
    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const notifications = await prisma.notification.findMany({
      where,
      include: { patient: true, template: true },
      orderBy: { createdAt: 'desc' },
    });

    if (format === 'csv') {
      const csvHeader = 'ID,患者,手机号,渠道,模板,状态,创建时间\n';
      const csvRows = notifications.map((n) =>
        `${n.id},${n.patient?.name || ''},${n.patient?.phone || ''},${n.channel},${n.template?.name || '自定义'},${n.status},${n.createdAt.toISOString()}`
      ).join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', `attachment; filename="notification-stats-${Date.now()}.csv`);

      return csvHeader + csvRows;
    }

    reply.header('Content-Type', 'application/json');
    reply.header('Content-Disposition', `attachment; filename="notification-stats-${Date.now()}.json"`);

    return {
      success: true,
      data: { notifications },
    };
  });
}
