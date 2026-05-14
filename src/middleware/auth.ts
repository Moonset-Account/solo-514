import fp from 'fastify-plugin';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import { createError, ErrorCode } from '../utils/errors';
import { Role } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'dental-clinic-secret-2024';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: Role;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthUser;
  }
}

export function generateToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '24h' });
}

export function verifyToken(token: string): AuthUser {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch (error) {
    throw createError(ErrorCode.UNAUTHORIZED, 'Token无效或已过期');
  }
}

async function authPlugin(fastify: FastifyInstance) {
  fastify.decorateRequest('user', null);

  fastify.decorate('requireRole', function(...roles: string[]) {
    return async (request: FastifyRequest, reply: FastifyReply) => {
      if (!roles.includes(request.user.role)) {
        throw createError(ErrorCode.FORBIDDEN, '无权限执行此操作');
      }
    };
  });

  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    const publicPaths = ['/api/auth/login', '/docs', '/docs/static', '/swagger.json', '/health'];
    
    if (publicPaths.some((path) => request.url.startsWith(path))) {
      return;
    }

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw createError(ErrorCode.UNAUTHORIZED, '缺少Authorization头');
    }

    const token = authHeader.slice(7);
    try {
      const user = verifyToken(token);
      request.user = user;
    } catch (error) {
      throw error;
    }
  });
}

export default fp(authPlugin);
