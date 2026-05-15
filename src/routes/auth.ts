import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../lib/prisma';
import { generateToken, hashPassword } from '../lib/auth';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';

interface LoginRequest {
  email: string;
  password: string;
}

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/login', {
    schema: {
      description: '用户登录',
      tags: ['认证'],
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', description: '邮箱' },
          password: { type: 'string', description: '密码' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            message: { type: 'string' },
            data: {
              type: 'object',
              properties: {
                token: { type: 'string' },
                user: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    email: { type: 'string' },
                    name: { type: 'string' },
                    role: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    handler: async (request: FastifyRequest<{ Body: LoginRequest }>, reply: FastifyReply) => {
      const { email, password } = request.body;
      const hashedPassword = hashPassword(password);

      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user || user.password !== hashedPassword) {
        return reply.status(401).send({
          code: ErrorCodes.AUTH_FAILED,
          message: ErrorMessages[ErrorCodes.AUTH_FAILED],
        });
      }

      if (!user.active) {
        return reply.status(403).send({
          code: ErrorCodes.PERMISSION_DENIED,
          message: '用户已被禁用',
        });
      }

      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role as any,
      });

      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          },
        },
      };
    },
  });

  fastify.get('/me', {
    preHandler: [fastify.authenticate],
    schema: {
      description: '获取当前用户信息',
      tags: ['认证'],
      security: [{ bearerAuth: [] }],
    },
    handler: async (request: FastifyRequest) => {
      const user = (request as any).user;
      return {
        code: ErrorCodes.SUCCESS,
        message: ErrorMessages[ErrorCodes.SUCCESS],
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          createdAt: user.createdAt,
        },
      };
    },
  });
}
