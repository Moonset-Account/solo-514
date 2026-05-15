import { User } from '@prisma/client';
import { FastifyRequest, FastifyReply } from 'fastify';
import { UserRoleType } from './common';

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRoles: (...roles: string[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }

  interface FastifyRequest {
    user: User;
  }
}
