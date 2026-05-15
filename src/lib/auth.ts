import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';
import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from './prisma';
import { ErrorCodes, ErrorMessages } from '../types/error-codes';
import { UserRoleType } from '../types/common';

const JWT_SECRET = process.env.JWT_SECRET || 'background-check-secret-key-2024';
const JWT_EXPIRES_IN = '24h';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: string;
}

export function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}

export function generateToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): AuthTokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
  } catch {
    return null;
  }
}

export async function authMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({
      code: ErrorCodes.AUTH_FAILED,
      message: ErrorMessages[ErrorCodes.AUTH_FAILED],
    });
  }

  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  
  if (!payload) {
    return reply.status(401).send({
      code: ErrorCodes.TOKEN_EXPIRED,
      message: ErrorMessages[ErrorCodes.TOKEN_EXPIRED],
    });
  }

  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user || !user.active) {
    return reply.status(401).send({
      code: ErrorCodes.AUTH_FAILED,
      message: ErrorMessages[ErrorCodes.AUTH_FAILED],
    });
  }

  request.user = user;
}

export function requireRoles(...roles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user;
    if (!user || !roles.includes(user.role)) {
      return reply.status(403).send({
        code: ErrorCodes.PERMISSION_DENIED,
        message: ErrorMessages[ErrorCodes.PERMISSION_DENIED],
      });
    }
  };
}

export default authMiddleware;
