import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { screeningEngine } from '../lib/screening-engine';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { createAuditLog, getRequestMetadata } from '../lib/audit';
import { ApplicationStatus, UserRole } from '../types/common';

export default async function screeningRoutes(fastify: FastifyInstance) {
  fastify.post('/:id/run', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '执行规则筛查',
      tags: ['规则筛查'],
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
        include: { candidate: true },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.APPLICATION_NOT_FOUND,
          message: ErrorMessages[ErrorCodes.APPLICATION_NOT_FOUND],
        });
      }

      if (application.status !== ApplicationStatus.SUBMITTED && application.status !== ApplicationStatus.RETURNED) {
        return reply.status(400).send({
          code: ErrorCodes.APPLICATION_STATUS_INVALID,
          message: '只有已提交状态的申请才能执行筛查',
        });
      }

      await prisma.application.update({
        where: { id: request.params.id },
        data: { status: ApplicationStatus.SCREENING },
      });

      const engine = await screeningEngine.loadRules();
      const summary = await engine.execute({
        candidate: application.candidate,
        applicationId: application.id,
      });

      await engine.saveResults(application.id, summary);

      const user = (request as any).user;
      await createAuditLog({
        userId: user.id,
        action: 'SCREEN',
        entityType: 'Application',
        entityId: application.id,
        applicationId: application.id,
        newValue: {
          riskScore: summary.totalScore,
          riskLevel: summary.overallRiskLevel,
          priority: summary.priority,
          hitRules: summary.hitRules.length,
        },
        ...getRequestMetadata(request),
      });

      const updatedApplication = await prisma.application.findUnique({
        where: { id: request.params.id },
        include: { screenResults: { include: { rule: true } } },
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          summary,
          application: updatedApplication,
        },
      };
    },
  });

  fastify.get('/rules', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取所有筛查规则',
      tags: ['规则筛查'],
      security: [{ bearerAuth: [] }],
    },
    handler: async () => {
      const rules = await prisma.screeningRule.findMany({
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      });
      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: rules,
      };
    },
  });

  fastify.post('/rules', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN)],
    schema: {
      description: '创建筛查规则',
      tags: ['规则筛查'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name', 'code', 'type', 'expression', 'riskLevel', 'riskScore'],
        properties: {
          name: { type: 'string', description: '规则名称' },
          code: { type: 'string', description: '规则编码' },
          type: { type: 'string', description: '规则类型' },
          description: { type: 'string', description: '规则描述' },
          expression: { type: 'string', description: '规则表达式' },
          riskLevel: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], description: '风险等级' },
          riskScore: { type: 'number', description: '风险分值' },
          priority: { type: 'number', description: '优先级' },
        },
      },
    },
    handler: async (request: FastifyRequest, reply) => {
      try {
        const rule = await prisma.screeningRule.create({
          data: request.body as any,
        });
        return {
          code: ErrorCodes.SUCCESS,
          message: ErrorMessages[ErrorCodes.SUCCESS],
          data: rule,
        };
      } catch (error: any) {
        if (error.code === 'P2002') {
          return reply.status(409).send({
            code: ErrorCodes.PARAMS_INVALID,
            message: '规则编码已存在',
          });
        }
        throw error;
      }
    },
  });

  fastify.get('/:id/results', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取筛查结果',
      tags: ['规则筛查'],
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>) => {
      const results = await prisma.screenResult.findMany({
        where: { applicationId: request.params.id },
        include: { rule: true },
        orderBy: { riskScore: 'desc' },
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: results,
      };
    },
  });
}
