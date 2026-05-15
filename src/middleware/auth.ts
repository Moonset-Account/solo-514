import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '../types/enums';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import prisma from '../config/prisma';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
    username: string;
  };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw UnauthorizedError();
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET) as any;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId }
    });

    if (!user) {
      throw UnauthorizedError();
    }

    req.user = {
      id: user.id,
      role: user.role as UserRole,
      username: user.username
    };

    next();
  } catch (error) {
    next(UnauthorizedError());
  }
};

export const requireRoles = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      throw UnauthorizedError();
    }
    if (!roles.includes(req.user.role)) {
      throw ForbiddenError();
    }
    next();
  };
};