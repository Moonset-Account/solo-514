import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';

export default async function auditLogRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, userId, action, resource, startDate, endDate } = request.query as any;

    const where: any = {};

    if (userId) {
      where.userId = userId;
    }

    if (action) {
      where.action = action;
    }

    if (resource) {
      where.resource = resource;
    }

    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: true },
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      success: true,
      data: {
        logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  });

  fastify.post('/', async (request, reply) => {
    const { action, resource, resourceId, oldValue, newValue } = request.body as any;

    const log = await prisma.auditLog.create({
      data: {
        userId: request.user.id,
        action,
        resource,
        resourceId,
        oldValue,
        newValue,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      },
    });

    return {
      success: true,
      data: { log },
    };
  });

  fastify.get('/export', async (request, reply) => {
    const { startDate, endDate, format = 'json' } = request.query as any;

    const where: any = {};
    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const logs = await prisma.auditLog.findMany({
      where,
      include: { user: true },
      orderBy: { createdAt: 'desc' },
    });

    if (format === 'csv') {
      const csvHeader = 'ID,用户,操作,资源,资源ID,IP地址,时间\n';
      const csvRows = logs.map((log) =>
        `${log.id},${log.user?.name || '系统'},${log.action},${log.resource},${log.resourceId || ''},${log.ipAddress || ''},${log.createdAt.toISOString()}`
      ).join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', `attachment; filename="audit-logs-${Date.now()}.csv`);

      return csvHeader + csvRows;
    }

    reply.header('Content-Type', 'application/json');
    reply.header('Content-Disposition', `attachment; filename="audit-logs-${Date.now()}.json"`);

    return {
      success: true,
      data: { logs },
    };
  });
}
