import { Context, Next } from "koa";
import jwt from "jsonwebtoken";
import { AppError, ErrorCodes } from "../utils/errorCodes";
import { JWT_SECRET } from "../config";

export interface AuthUser {
  id: string;
  username: string;
  role: "applicant" | "reviewer" | "admin";
  name: string;
}

declare module "koa" {
  interface Context {
    state: {
      user?: AuthUser;
    };
  }
}

export const generateToken = (user: AuthUser): string => {
  return jwt.sign(user, JWT_SECRET, { expiresIn: "24h" });
};

export const authMiddleware = async (ctx: Context, next: Next) => {
  const authHeader = ctx.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(ErrorCodes.UNAUTHORIZED);
  }

  const token = authHeader.substring(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    ctx.state.user = decoded;
    await next();
  } catch {
    throw new AppError(ErrorCodes.UNAUTHORIZED);
  }
};

export const requireRoles = (...roles: string[]) => {
  return async (ctx: Context, next: Next) => {
    if (!ctx.state.user) {
      throw new AppError(ErrorCodes.UNAUTHORIZED);
    }
    if (!roles.includes(ctx.state.user.role)) {
      throw new AppError(ErrorCodes.FORBIDDEN);
    }
    await next();
  };
};
