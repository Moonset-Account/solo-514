import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { UserRole } from '../types/common';
import { createAuditLog, getRequestMetadata } from '../lib/audit';
import { getPaginationParams, buildPaginationResult } from '../lib/utils';

interface CreateCandidateRequest {
  idCard: string;
  name: string;
  phone?: string;
  email?: string;
  gender?: string;
  birthDate?: string;
  education?: string;
  address?: string;
}

interface UpdateCandidateRequest extends Partial<CreateCandidateRequest> {}

interface QueryCandidateRequest {
  page?: number;
  pageSize?: number;
  name?: string;
  idCard?: string;
}

export default async function candidateRoutes(fastify: FastifyInstance) {
  fastify.post('/', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.SUBMITTER)],
    schema: {
      description: '创建候选人',
      tags: ['候选人管理'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['idCard', 'name'],
        properties: {
          idCard: { type: 'string', description: '身份证号' },
          name: { type: 'string', description: '姓名' },
          phone: { type: 'string', description: '手机号' },
          email: { type: 'string', format: 'email', description: '邮箱' },
          gender: { type: 'string', enum: ['男', '女', '其他'] },
          birthDate: { type: 'string', format: 'date' },
          education: { type: 'string', description: '学历' },
          address: { type: 'string', description: '地址' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Body: CreateCandidateRequest }>, reply) => {
      const existing = await prisma.candidate.findUnique({
        where: { idCard: request.body.idCard },
      });

      if (existing) {
        return reply.status(409).send({
          code: ErrorCodes.CANDIDATE_ALREADY_EXISTS,
          message: ErrorMessages[ErrorCodes.CANDIDATE_ALREADY_EXISTS],
        });
      }

      const candidate = await prisma.candidate.create({
        data: {
          ...request.body,
          birthDate: request.body.birthDate ? new Date(request.body.birthDate) : undefined,
        },
      });

      const user = (request as any).user;
      await createAuditLog({
        userId: user.id,
        action: 'CREATE',
        entityType: 'Candidate',
        entityId: candidate.id,
        newValue: candidate,
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: candidate,
      };
    },
  });

  fastify.get('/', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '分页查询候选人列表',
      tags: ['候选人管理'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', minimum: 1 },
          pageSize: { type: 'number', minimum: 1, maximum: 100 },
          name: { type: 'string', description: '姓名模糊搜索' },
          idCard: { type: 'string', description: '身份证号精确搜索' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Querystring: QueryCandidateRequest }>) => {
      const { page, pageSize, skip, take } = getPaginationParams(request.query);
      const where: any = {};

      if (request.query.name) {
        where.name = { contains: request.query.name };
      }
      if (request.query.idCard) {
        where.idCard = request.query.idCard;
      }

      const [data, total] = await Promise.all([
        prisma.candidate.findMany({
          where,
          skip,
          take,
          orderBy: { createdAt: 'desc' },
        }),
        prisma.candidate.count({ where }),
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
      description: '获取候选人详情',
      tags: ['候选人管理'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '候选人ID' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>, reply) => {
      const candidate = await prisma.candidate.findUnique({
        where: { id: request.params.id },
        include: { applications: true },
      });

      if (!candidate) {
        return reply.status(404).send({
          code: ErrorCodes.CANDIDATE_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.CANDIDATE_NOT_FOUND],
        });
      }

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: candidate,
      };
    },
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.SUBMITTER)],
    schema: {
      description: '更新候选人信息',
      tags: ['候选人管理'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '候选人ID' },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: { id: string }; Body: UpdateCandidateRequest }>,
      reply
    ) => {
      const existing = await prisma.candidate.findUnique({
        where: { id: request.params.id },
      });

      if (!existing) {
        return reply.status(404).send({
          code: ErrorCodes.CANDIDATE_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.CANDIDATE_NOT_FOUND],
        });
      }

      const candidate = await prisma.candidate.update({
        where: { id: request.params.id },
        data: {
          ...request.body,
          birthDate: request.body.birthDate ? new Date(request.body.birthDate) : undefined,
        },
      });

      const user = (request as any).user;
      await createAuditLog({
        userId: user.id,
        action: 'UPDATE',
        entityType: 'Candidate',
        entityId: candidate.id,
        oldValue: existing,
        newValue: candidate,
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: candidate,
      };
    },
  });
}
