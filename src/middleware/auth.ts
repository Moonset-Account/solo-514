import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import jwt from 'jsonwebtoken';
import { AppError, ErrorCodes } from '../utils/errors';
import { db } from '../db';
import { eq } from 'drizzle-orm';
import { users } from '../db/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'auto3-renewal-secret-key-2024';

export interface AuthUser {
  id: number;
  username: string;
  role: 'admin' | 'manager' | 'operator';
}

declare module 'hono' {
  interface ContextVariableMap {
    user: AuthUser;
  }
}

export function authMiddleware(roles?: ('admin' | 'manager' | 'operator')[]) {
  return createMiddleware(async (c, next) => {
    try {
      const authHeader = c.req.header('Authorization');
      const token = authHeader?.replace('Bearer ', '') || getCookie(c, 'token');

      if (!token) {
        throw new AppError(ErrorCodes.UNAUTHORIZED, '未提供认证令牌', 401);
      }

      const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
      const user = await db.select().from(users).where(eq(users.id, decoded.userId)).get();

      if (!user) {
        throw new AppError(ErrorCodes.UNAUTHORIZED, '用户不存在', 401);
      }

      if (roles && !roles.includes(user.role)) {
        throw new AppError(ErrorCodes.FORBIDDEN, '权限不足', 403);
      }

      c.set('user', {
        id: user.id,
        username: user.username,
        role: user.role,
      });

      await next();
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(ErrorCodes.UNAUTHORIZED, '认证令牌无效', 401);
    }
  });
}

export function generateToken(userId: number): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}
