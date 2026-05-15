import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { createAuditLog, getRequestMetadata } from '../lib/audit';
import { ApplicationStatus, UserRole } from '../types/common';

interface SubmitReviewRequest {
  decision: string;
  comments: string;
  parentReviewId?: string;
}

export default async function reviewRoutes(fastify: FastifyInstance) {
  fastify.post('/queue/claim', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '领取一个复核任务（按优先级排序）',
      tags: ['复核流程'],
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: FastifyRequest, reply) => {
      const user = (request as any).user;

      const claimedCount = await prisma.application.count({
        where: {
          assignedToId: user.id,
          status: ApplicationStatus.UNDER_REVIEW,
        },
      });

      if (claimedCount >= 5) {
        return reply.status(400).send({
          code: ErrorCodes.QUEUE_ALREADY_CLAIMED,
          message: '已达到最大领取数量限制（5个）',
        });
      }

      const application = await prisma.application.findFirst({
        where: {
          status: { in: [ApplicationStatus.PENDING_REVIEW, ApplicationStatus.RETURNED] },
          assignedToId: null,
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
        include: { candidate: true },
      });

      if (!application) {
        return reply.status(404).send({
          code: ErrorCodes.QUEUE_EMPTY,
          message: ErrorMessages[ErrorCodes.QUEUE_EMPTY],
        });
      }

      const updated = await prisma.application.update({
        where: { id: application.id },
        data: {
          assignedToId: user.id,
          status: ApplicationStatus.UNDER_REVIEW,
        },
        include: { candidate: true, sourceChannel: true },
      });

      await createAuditLog({
        userId: user.id,
        action: 'ASSIGN',
        entityType: 'Application',
        entityId: updated.id,
        applicationId: updated.id,
        newValue: { assignedToId: user.id, status: ApplicationStatus.UNDER_REVIEW },
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: updated,
      };
    },
  });

  fastify.post('/queue/:id/release', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '释放已领取的复核任务',
      tags: ['复核流程'],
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

      const user = (request as any).user;
      if (application.assignedToId !== user.id && user.role !== UserRole.ADMIN) {
        return reply.status(403).send({
          code: ErrorCodes.PERMISSION_DENIED,
          message: '只能释放自己领取的任务',
        });
      }

      const updated = await prisma.application.update({
        where: { id: request.params.id },
        data: {
          assignedToId: null,
          status: ApplicationStatus.PENDING_REVIEW,
        },
      });

      await createAuditLog({
        userId: user.id,
        action: 'ASSIGN',
        entityType: 'Application',
        entityId: updated.id,
        applicationId: updated.id,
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

  fastify.get('/queue/my', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '获取我领取的复核任务',
      tags: ['复核流程'],
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: FastifyRequest) => {
      const user = (request as any).user;
      const applications = await prisma.application.findMany({
        where: {
          assignedToId: user.id,
          status: ApplicationStatus.UNDER_REVIEW,
        },
        include: { candidate: true },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: applications,
      };
    },
  });

  fastify.post('/:id/review', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN, UserRole.REVIEWER)],
    schema: {
      description: '提交复核意见',
      tags: ['复核流程'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '申请ID' },
        },
      },
      body: {
        type: 'object',
        required: ['decision', 'comments'],
        properties: {
          decision: {
            type: 'string',
            enum: ['APPROVED', 'REJECTED', 'RETURNED'],
            description: '复核决定',
          },
          comments: { type: 'string', description: '复核意见' },
          parentReviewId: { type: 'string', description: '父复核意见ID（用于回复）' },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Params: { id: string }; Body: SubmitReviewRequest }>,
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
      if (application.assignedToId !== user.id && user.role !== UserRole.ADMIN) {
        return reply.status(403).send({
          code: ErrorCodes.PERMISSION_DENIED,
          message: '只能复核自己领取的任务',
        });
      }

      const previousStatus = application.status;

      const review = await prisma.$transaction(async (tx) => {
        const newReview = await tx.review.create({
          data: {
            applicationId: request.params.id,
            reviewerId: user.id,
            reviewType: 'INITIAL',
            comments: request.body.comments,
            decision: request.body.decision,
            previousStatus: previousStatus,
            parentReviewId: request.body.parentReviewId,
          },
          include: { reviewer: true },
        });

        const updateData: any = {
          status: request.body.decision,
        };

        if (request.body.decision === ApplicationStatus.APPROVED) {
          updateData.completedAt = new Date();
          updateData.assignedToId = null;
        } else if (request.body.decision === ApplicationStatus.REJECTED) {
          updateData.completedAt = new Date();
          updateData.assignedToId = null;
        } else if (request.body.decision === ApplicationStatus.RETURNED) {
          updateData.assignedToId = null;
        }

        await tx.application.update({
          where: { id: request.params.id },
          data: updateData,
        });

        return newReview;
      });

      const actionMap: Record<string, string> = {
        [ApplicationStatus.APPROVED]: 'APPROVE',
        [ApplicationStatus.REJECTED]: 'REJECT',
        [ApplicationStatus.RETURNED]: 'RETURN',
      };

      await createAuditLog({
        userId: user.id,
        action: (actionMap[request.body.decision] || 'REVIEW') as any,
        entityType: 'Review',
        entityId: review.id,
        applicationId: application.id,
        oldValue: { status: previousStatus },
        newValue: { status: request.body.decision, comments: request.body.comments },
        ...getRequestMetadata(request),
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: review,
      };
    },
  });

  fastify.get('/:id/reviews', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取复核意见链（按时间线）',
      tags: ['复核流程'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '申请ID' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Params: { id: string } }>) => {
      const reviews = await prisma.review.findMany({
        where: { applicationId: request.params.id },
        include: {
          reviewer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { reviewedAt: 'asc' },
      });

      const reviewMap = new Map();
      const rootReviews: any[] = [];

      reviews.forEach((review) => {
        const reviewWithReplies = { ...review, replies: [] };
        reviewMap.set(review.id, reviewWithReplies);

        if (review.parentReviewId && reviewMap.has(review.parentReviewId)) {
          reviewMap.get(review.parentReviewId).replies.push(reviewWithReplies);
        } else {
          rootReviews.push(reviewWithReplies);
        }
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          timeline: reviews,
          threaded: rootReviews,
        },
      };
    },
  });

  fastify.post('/batch-review', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN)],
    schema: {
      description: '批量复核',
      tags: ['复核流程'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['applicationIds', 'decision', 'comments'],
        properties: {
          applicationIds: { type: 'array', items: { type: 'string' }, description: '申请ID列表' },
          decision: { type: 'string', enum: ['APPROVED', 'REJECTED'], description: '复核决定' },
          comments: { type: 'string', description: '复核意见' },
        },
      },
    },
    handler: async (
      request: FastifyRequest<{ Body: { applicationIds: string[]; decision: string; comments: string } }>
    ) => {
      const user = (request as any).user;
      const results = [];

      for (const applicationId of request.body.applicationIds) {
        try {
          const application = await prisma.application.findUnique({
            where: { id: applicationId },
          });

          if (!application || application.status !== ApplicationStatus.PENDING_REVIEW) {
            results.push({ id: applicationId, success: false, reason: '状态不合法' });
            continue;
          }

          await prisma.$transaction(async (tx) => {
            await tx.review.create({
              data: {
                applicationId,
                reviewerId: user.id,
                reviewType: 'BATCH',
                comments: request.body.comments,
                decision: request.body.decision,
                previousStatus: application.status,
              },
            });

            await tx.application.update({
              where: { id: applicationId },
              data: {
                status: request.body.decision,
                completedAt: new Date(),
                assignedToId: null,
              },
            });
          });

          results.push({ id: applicationId, success: true });
        } catch (error) {
          results.push({ id: applicationId, success: false, reason: String(error) });
        }
      }

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          total: request.body.applicationIds.length,
          success: results.filter((r) => r.success).length,
          failed: results.filter((r) => !r.success).length,
          results,
        },
      };
    },
  });
}
