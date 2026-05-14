import { Context, Next } from 'koa';
import { verifyToken } from '../utils/jwt';
import { createError } from '../utils/errors';

export interface AuthContext extends Context {
  state: {
    user: {
      userId: string;
      username: string;
      role: string;
    };
  };
}

export async function authenticate(ctx: AuthContext, next: Next) {
  const authHeader = ctx.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError.unauthorized('缺少有效的认证令牌');
  }

  const token = authHeader.substring(7);
  
  try {
    const payload = verifyToken(token);
    ctx.state.user = payload;
    await next();
  } catch (err) {
    throw createError.unauthorized('认证令牌无效或已过期');
  }
}

export function requireRole(...roles: string[]) {
  return async (ctx: AuthContext, next: Next) => {
    if (!ctx.state.user) {
      throw createError.unauthorized('未登录');
    }
    
    if (!roles.includes(ctx.state.user.role)) {
      throw createError.forbidden(`需要以下角色之一: ${roles.join(', ')}`);
    }
    
    await next();
  };
}
