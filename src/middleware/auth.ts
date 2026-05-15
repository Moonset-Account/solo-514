import type { Context, Next } from 'hono';
import { errorResponse } from '../utils/response.js';
import { ErrorCode } from '../types/index.js';
import type { AuthUser, UserRole } from '../types/index.js';

export async function authMiddleware(c: Context, next: Next) {
  const userId = c.req.header('X-User-ID');
  const userName = c.req.header('X-User-Name');
  const userRole = c.req.header('X-User-Role') as UserRole;

  if (!userId || !userName || !userRole) {
    return c.json(
      errorResponse(ErrorCode.UNAUTHORIZED, '缺少认证信息'),
      401
    );
  }

  const validRoles: UserRole[] = ['APPLICANT', 'REVIEWER', 'ADMIN', 'AUDITOR'];
  if (!validRoles.includes(userRole)) {
    return c.json(
      errorResponse(ErrorCode.FORBIDDEN, '无效的用户角色'),
      403
    );
  }

  c.set('user', {
    id: userId,
    name: userName,
    role: userRole,
  });

  await next();
}

export function requireRole(...roles: UserRole[]) {
  return async (c: Context, next: Next) => {
    const user = c.get('user') as AuthUser;
    if (!user) {
      return c.json(
        errorResponse(ErrorCode.UNAUTHORIZED, '未授权'),
        401
      );
    }

    if (!roles.includes(user.role)) {
      return c.json(
        errorResponse(ErrorCode.FORBIDDEN, '权限不足'),
        403
      );
    }

    await next();
  };
}

export function getCurrentUser(c: Context): AuthUser {
  return c.get('user') as AuthUser;
}
