import { FastifyInstance, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { UserRole } from '../types/common';

export default async function channelRoutes(fastify: FastifyInstance) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取所有来源渠道',
      tags: ['来源渠道'],
      security: [{ bearerAuth: [] }],
    },
    handler: async () => {
      const data = await prisma.sourceChannel.findMany({
        where: { active: true },
        orderBy: { name: 'asc' },
      });
      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data,
      };
    },
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, fastify.requireRoles(UserRole.ADMIN)],
    schema: {
      description: '创建来源渠道',
      tags: ['来源渠道'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name', 'code'],
        properties: {
          name: { type: 'string', description: '渠道名称' },
          code: { type: 'string', description: '渠道编码' },
          description: { type: 'string', description: '描述' },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Body: { name: string; code: string; description?: string } }>, reply) => {
      try {
        const channel = await prisma.sourceChannel.create({
          data: request.body,
        });
        return {
          code: ErrorCodes.SUCCESS,
          message: ErrorMessages[ErrorCodes.SUCCESS],
          data: channel,
        };
      } catch (error: any) {
        if (error.code === 'P2002') {
          return reply.status(409).send({
            code: ErrorCodes.PARAMS_INVALID,
            message: '渠道名称或编码已存在',
          });
        }
        throw error;
      }
    },
  });
}
