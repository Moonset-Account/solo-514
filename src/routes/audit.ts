import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { UserRole } from '../types/common';
import { getPaginationParams } from '../lib/utils';

interface QueryAuditRequest {
  page?: number;
  pageSize?: number;
  applicationId?: string;
  userId?: string;
  action?: string;
  entityType?: string;
  startDate?: string;
  endDate?: string;
}

export default async function auditRoutes(fastify: FastifyInstance) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN)],
    schema: {
      description: '获取审计日志',
      tags: ['审计日志'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number' },
          pageSize: { type: 'number' },
          applicationId: { type: 'string' },
          userId: { type: 'string' },
          action: { type: 'string' },
          entityType: { type: 'string' },
          startDate: { type: 'string', format: 'date' },
          endDate: { type: 'string', format: 'date' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Querystring: QueryAuditRequest }>) => {
      const { page, pageSize, skip, take } = getPaginationParams(request.query);
      const where: any = {};

      if (request.query.applicationId) {
        where.applicationId = request.query.applicationId;
      }
      if (request.query.userId) {
        where.userId = request.query.userId;
      }
      if (request.query.action) {
        where.action = request.query.action;
      }
      if (request.query.entityType) {
        where.entityType = request.query.entityType;
      }
      if (request.query.startDate) {
        where.createdAt = { ...where.createdAt, gte: new Date(request.query.startDate) };
      }
      if (request.query.endDate) {
        where.createdAt = { ...where.createdAt, lte: new Date(request.query.endDate) };
      }

      const [data, total] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          skip,
          take,
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.auditLog.count({ where }),
      ]);

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          list: data,
          pagination: {
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
          },
        },
      };
    },
  });

  fastify.get('/statistics/dashboard', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取仪表盘统计数据',
      tags: ['统计报表'],
      security: [{ bearerAuth: [] }],
    },
    handler: async () => {
      const [totalApplications, pendingCount, approvedCount, rejectedCount, todayCount] =
        await Promise.all([
          prisma.application.count(),
          prisma.application.count({ where: { status: 'PENDING_REVIEW' } }),
          prisma.application.count({ where: { status: 'APPROVED' } }),
          prisma.application.count({ where: { status: 'REJECTED' } }),
          prisma.application.count({
            where: {
              createdAt: {
                gte: new Date(new Date().setHours(0, 0, 0, 0)),
              },
            },
          }),
        ]);

      const riskDistribution = await prisma.application.groupBy({
        by: ['riskLevel'],
        where: { riskLevel: { not: null } },
        _count: true,
      });

      const sourceChannelStats = await prisma.sourceChannel.findMany({
        include: {
          _count: {
            select: { applications: true },
          },
        },
        where: { active: true },
      });

      const recentActivity = await prisma.auditLog.findMany({
        take: 10,
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          overview: {
            total: totalApplications,
            pending: pendingCount,
            approved: approvedCount,
            rejected: rejectedCount,
            todayNew: todayCount,
          },
          riskDistribution: riskDistribution.map((item) => ({
            level: item.riskLevel,
            count: item._count,
          })),
          sourceChannelStats: sourceChannelStats.map((channel) => ({
            id: channel.id,
            name: channel.name,
            code: channel.code,
            count: channel._count.applications,
          })),
          recentActivity,
        },
      };
    },
  });

  fastify.get('/statistics/trend', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取申请趋势数据',
      tags: ['统计报表'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          days: { type: 'number', default: 30, description: '统计天数' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Querystring: { days?: number } }>) => {
      const days = request.query.days || 30;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const applications = await prisma.application.findMany({
        where: {
          createdAt: { gte: startDate },
        },
        select: { createdAt: true, status: true, riskLevel: true },
      });

      const dailyStats: Record<string, any> = {};

      for (let i = 0; i < days; i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);
        const dateStr = date.toISOString().split('T')[0];
        dailyStats[dateStr] = { total: 0, approved: 0, rejected: 0, pending: 0 };
      }

      applications.forEach((app) => {
        const dateStr = app.createdAt.toISOString().split('T')[0];
        if (dailyStats[dateStr]) {
          dailyStats[dateStr].total++;
          if (app.status === 'APPROVED') dailyStats[dateStr].approved++;
          if (app.status === 'REJECTED') dailyStats[dateStr].rejected++;
          if (app.status === 'PENDING_REVIEW') dailyStats[dateStr].pending++;
        }
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          days,
          trend: Object.entries(dailyStats).map(([date, stats]) => ({ date, ...stats })),
        },
      };
    },
  });

  fastify.get('/export/applications', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN)],
    schema: {
      description: '导出申请数据',
      tags: ['统计报表'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          status: { type: 'string' },
          startDate: { type: 'string', format: 'date' },
          endDate: { type: 'string', format: 'date' },
        },
      },
    },
    handler: async (request: FastifyRequest) => {
      const query = request.query as any;
      const where: any = {};
      if (query.status) where.status = query.status;
      if (query.startDate) where.createdAt = { ...where.createdAt, gte: new Date(query.startDate) };
      if (query.endDate) where.createdAt = { ...where.createdAt, lte: new Date(query.endDate) };

      const applications = await prisma.application.findMany({
        where,
        include: {
          candidate: true,
          sourceChannel: true,
          submitter: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      const exportData = applications.map((app) => ({
        申请ID: app.id,
        候选人姓名: app.candidate.name,
        身份证号: app.candidate.idCard,
        手机号: app.candidate.phone,
        学历: app.candidate.education,
        职位: app.position,
        项目名称: app.projectName,
        客户名称: app.clientName,
        来源渠道: app.sourceChannel.name,
        提交人: app.submitter.name,
        风险等级: app.riskLevel,
        风险分值: app.riskScore,
        优先级: app.priority,
        状态: app.status,
        创建时间: app.createdAt.toISOString(),
        完成时间: app.completedAt?.toISOString() || '',
      }));

      const user = (request as any).user;
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: 'EXPORT',
          entityType: 'Application',
          entityId: 'BATCH',
        },
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          total: exportData.length,
          data: exportData,
          exportAt: new Date().toISOString(),
        },
      };
    },
  });
}
