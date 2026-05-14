import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { generateToken } from '../middleware/auth';

export default async function authRoutes(fastify: FastifyInstance) {
  fastify.post<{
    Body: { username: string; password: string };
  }>('/login', {
    schema: {
      body: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string' },
          password: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => {
    const { username, password } = request.body;

    const user = await prisma.user.findUnique({
      where: { username, deletedAt: null },
    });

    if (!user || user.password !== password) {
      throw createError(ErrorCode.UNAUTHORIZED, '用户名或密码错误');
    }

    const token = generateToken({
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });

    return {
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
        },
      },
    };
  });

  fastify.get('/me', async (request, reply) => {
    return {
      success: true,
      data: {
        user: request.user,
      },
    };
  });
}
