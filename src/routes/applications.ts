import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { createAuditLog, getRequestMetadata } from '../lib/audit';
import { getPaginationParams, buildPaginationResult } from '../lib/utils';
import { ApplicationStatus, UserRole } from '../types/common';

interface CreateApplicationRequest {
  idempotencyKey: string;
  candidateId: string;
  sourceChannelId: string;
  position: string;
  projectName?: string;
  clientName?: string;
  expectedStartDate?: string;
}

interface QueryApplicationRequest {
  page?: number;
  pageSize?: number;
  status?: string;
  candidateName?: string;
  position?: string;
  riskLevel?: string;
}

interface AddAttachmentRequest {
  fileName: string;
  fileType: string;
  fileSize: number;
  fileUrl: string;
  category: string;
  description?: string;
}

export default async function applicationRoutes(fastify: FastifyInstance) {
  fastify.post('/', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.SUBMITTER)],
    schema: {
      description: '创建背景调查申请',
      tags: ['申请管理'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['idempotencyKey', 'candidateId', 'sourceChannelId', 'position'],
        properties: {
          idempotencyKey: { type: 'string', description: '幂等键' },
          candidateId: { type: 'string', description: '候选人ID' },
          sourceChannelId: { type: 'string', description: '来源渠道ID' },
          position: { type: 'string', description: '职位' },
          projectName: { type: 'string', description: '项目名称' },
          clientName: { type: 'string', description: '客户名称' },
          expectedStartDate: { type: 'string', format: 'date' },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Body: CreateApplicationRequest }>,
      reply
    ) => {
      const existing = await prisma.application.findUnique({
        where: { idempotencyKey: request.body.idempotencyKey },
      });

      if (existing) {
        return reply.status(409).send({
          code: ErrorCodes.IDEMPOTENCY_KEY_DUPLICATE,
          message: ErrorMessages[ErrorCodes.IDEMPOTENCY_KEY_DUPLICATE],
          data: existing,
        });
      }

      const candidate = await prisma.candidate.findUnique({
        where: { id: request.body.candidateId },
      });

      if (!candidate) {
        return reply.status(404).send({
          code: ErrorCodes.CANDIDATE_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.CANDIDATE_NOT_FOUND],
        });
      }

      const user = (request as any).user;
      const application = await prisma.application.create({
        data: {
          idempotencyKey: request.body.idempotencyKey,
          candidateId: request.body.candidateId,
          sourceChannelId: request.body.sourceChannelId,
          submitterId: user.id,
          position: request.body.position,
          projectName: request.body.projectName,
          clientName: request.body.clientName,
          expectedStartDate: request.body.expectedStartDate
            ? new Date(request.body.expectedStartDate)
            : undefined,
          status: ApplicationStatus.DRAFT,
        },
        include: { candidate: true, sourceChannel: true },
      });

      await createAuditLog({
        userId: user.id,
        action: 'CREATE',
        entityType: 'Application',
        entityId: application.id,
        applicationId: application.id,
        newValue: application,
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: application,
      };
    },
  });

  fastify.post('/:id/submit', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.SUBMITTER)],
    schema: {
      description: '提交申请进入筛查流程',
      tags: ['申请管理'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '申请ID' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
      const application = await prisma.application.findUnique({
        where: { id: request.params.id },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.APPLICATION_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.APPLICATION_NOT_FOUND],
        });
      }

      if (application.status !== ApplicationStatus.DRAFT && application.status !== ApplicationStatus.RETURNED) {
        return reply.status(400).send({
          code: ErrorCodes.APPLICATION_STATUS_INVALID,
          message: '只有草稿或退回状态的申请才能提交',
        });
      }

      const user = (request as any).user;
      const updated = await prisma.application.update({
        where: { id: request.params.id },
        data: { status: ApplicationStatus.SUBMITTED },
        include: { candidate: true, sourceChannel: true },
      });

      await createAuditLog({
        userId: user.id,
        action: 'SUBMIT',
        entityType: 'Application',
        entityId: updated.id,
        applicationId: updated.id,
        oldValue: { status: application.status },
        newValue: { status: ApplicationStatus.SUBMITTED },
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: updated,
      };
    },
  });

  fastify.get('/', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '分页查询申请列表',
      tags: ['申请管理'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', minimum: 1 },
          pageSize: { type: 'number', minimum: 1, maximum: 100 },
          status: { type: 'string', enum: Object.values(ApplicationStatus) },
          candidateName: { type: 'string', description: '候选人姓名模糊搜索' },
          position: { type: 'string', description: '职位模糊搜索' },
          riskLevel: { type: 'string', description: '风险等级' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Querystring: QueryApplicationRequest }>) => {
      const { page, pageSize, skip, take } = getPaginationParams(request.query);
      const where: any = {};

      if (request.query.status) {
        where.status = request.query.status;
      }
      if (request.query.candidateName) {
        where.candidate = { name: { contains: request.query.candidateName } };
      }
      if (request.query.position) {
        where.position = { contains: request.query.position };
      }
      if (request.query.riskLevel) {
        where.riskLevel = request.query.riskLevel;
      }

      const [data, total] = await Promise.all([
        prisma.application.findMany({
          where,
          skip,
          take,
          include: { candidate: true, sourceChannel: true },
          orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        }),
        prisma.application.count({ where }),
      ]);

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: buildPaginationResult(data, total, page, pageSize),
      };
    },
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取申请详情',
      tags: ['申请管理'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '申请ID' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
      const application = await prisma.application.findUnique({
        where: { id: request.params.id },
        include: {
          candidate: true,
          sourceChannel: true,
          attachments: true,
          screenResults: { include: { rule: true } },
          reviews: { include: { reviewer: true }, orderBy: { reviewedAt: 'desc' } },
        },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.APPLICATION_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.APPLICATION_NOT_FOUND],
        });
      }

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: application,
      };
    },
  });

  fastify.post('/:id/attachments', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.SUBMITTER)],
    schema: {
      description: '添加附件',
      tags: ['附件管理'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '申请ID' },
        },
      },
      body: {
        type: 'object',
        required: ['fileName', 'fileType', 'fileSize', 'fileUrl', 'category'],
        properties: {
          fileName: { type: 'string' },
          fileType: { type: 'string' },
          fileSize: { type: 'number' },
          fileUrl: { type: 'string' },
          category: { type: 'string', description: '附件分类：如学历证明、工作证明等' },
          description: { type: 'string' },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: { id: string }; Body: AddAttachmentRequest }>,
      reply
    ) => {
      const application = await prisma.application.findUnique({
        where: { id: request.params.id },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.APPLICATION_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.APPLICATION_NOT_FOUND],
        });
      }

      const user = (request as any).user;
      const attachment = await prisma.attachment.create({
        data: {
          applicationId: request.params.id,
          ...request.body,
          uploadedById: user.id,
        },
      });

      await createAuditLog({
        userId: user.id,
        action: 'CREATE',
        entityType: 'Attachment',
        entityId: attachment.id,
        applicationId: application.id,
        newValue: attachment,
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: attachment,
      };
    },
  });

  fastify.get('/:id/attachments', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取申请附件列表',
      tags: ['附件管理'],
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>) => {
      const attachments = await prisma.attachment.findMany({
        where: { applicationId: request.params.id },
        include: { uploadedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: attachments,
      };
    },
  });

  fastify.post('/queue/assign', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '从队列领取待复核申请',
      tags: ['队列管理'],
      security: [{ bearerAuth: [] }],
      body: { $ref: 'QueueAssignRequest#' },
    },
    handler: async (request: FastifyRequest<{ Body: { limit?: number } }>, reply) => {
      const user = (request as any).user;
      const limit = request.body.limit || 1;

      const applications = await prisma.application.findMany({
        where: {
          status: ApplicationStatus.PENDING_REVIEW,
          assignedToId: null,
        },
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        include: { candidate: true },
      });

      if (applications.length === 0) {
        return reply.status(200).send({
          code: ErrorCodes.SUCCESS,
          message: '当前没有待领取的申请',
          data: [],
        });
      }

      const updated = await Promise.all(
        applications.map((app) =>
          prisma.application.update({
            where: { id: app.id },
            data: { assignedToId: user.id, status: ApplicationStatus.UNDER_REVIEW },
          })
        )
      );

      await Promise.all(
        updated.map((app) =>
          createAuditLog({
            userId: user.id,
            action: 'ASSIGN',
            entityType: 'Application',
            entityId: app.id,
            applicationId: app.id,
            oldValue: { assignedToId: null, status: ApplicationStatus.PENDING_REVIEW },
            newValue: { assignedToId: user.id, status: ApplicationStatus.UNDER_REVIEW },
            ...getRequestMetadata(request),
          })
        )
      );

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: updated,
      };
    },
  });

  fastify.post('/queue/release', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '释放已领取的申请回队列',
      tags: ['队列管理'],
      security: [{ bearerAuth: [] }],
      body: { $ref: 'QueueReleaseRequest#' },
    },
    handler: async (request: FastifyRequest<{ Body: { applicationId: string } }>, reply) => {
      const user = (request as any).user;
      const { applicationId } = request.body;

      const application = await prisma.application.findUnique({
        where: { id: applicationId },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.APPLICATION_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.APPLICATION_NOT_FOUND],
        });
      }

      if (application.assignedToId !== user.id && user.role !== UserRole.ADMIN) {
        return reply.status(403).send({
          code: ErrorCodes.PERMISSION_DENIED,
          message: '只能释放自己领取的申请',
        });
      }

      const updated = await prisma.application.update({
        where: { id: applicationId },
        data: { assignedToId: null, status: ApplicationStatus.PENDING_REVIEW },
      });

      await createAuditLog({
        userId: user.id,
        action: 'RELEASE',
        entityType: 'Application',
        entityId: applicationId,
        applicationId,
        oldValue: { assignedToId: user.id, status: ApplicationStatus.UNDER_REVIEW },
        newValue: { assignedToId: null, status: ApplicationStatus.PENDING_REVIEW },
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: updated,
      };
    },
  });

  fastify.post('/export', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '导出申请数据',
      tags: ['统计报表'],
      security: [{ bearerAuth: [] }],
      body: { $ref: 'ExportRequest#' },
    },
    handler: async (request: FastifyRequest) => {
      const body = request.body as any;
      const { format = 'json', status, startDate, endDate } = body;
      const where: any = {};

      if (status) where.status = status;
      if (startDate) where.createdAt = { ...where.createdAt, gte: new Date(startDate) };
      if (endDate) where.createdAt = { ...where.createdAt, lte: new Date(endDate) };

      const applications = await prisma.application.findMany({
        where,
        include: { candidate: true, sourceChannel: true, reviews: true },
      });

      let result: any;
      if (format === 'csv') {
        const headers = ['ID', '候选人姓名', '身份证号', '状态', '风险等级', '创建时间'];
        const rows = applications.map((app) => [
          app.id,
          app.candidate?.name || '',
          app.candidate?.idCard || '',
          app.status,
          app.riskLevel || '',
          app.createdAt.toISOString(),
        ]);
        result = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      } else {
        result = applications;
      }

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          format,
          count: applications.length,
          data: result,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  });
}
