import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt';
import { sendError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, ErrorCodes.UNAUTHORIZED, '缺少有效的Authorization头', 401);
  }

  const token = authHeader.substring(7);

  try {
    const payload = verifyToken(token);
    req.user = payload;
    next();
  } catch (err) {
    return sendError(res, ErrorCodes.UNAUTHORIZED, 'Token无效或已过期', 401);
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendError(res, ErrorCodes.UNAUTHORIZED, '未登录', 401);
    }

    if (!roles.includes(req.user.role)) {
      return sendError(res, ErrorCodes.FORBIDDEN, '权限不足', 403);
    }

    next();
  };
}
