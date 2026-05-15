import { v4 as uuidv4 } from "uuid";
import jwt from "jsonwebtoken";
import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import { AppError, ErrorCodes } from "../utils/errorCodes";
import { JWT_SECRET, JWT_EXPIRES_IN } from "../config";

export interface LoginInput {
  username: string;
  password: string;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: string;
  department?: string;
}

export const login = async (input: LoginInput) => {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.username, input.username), eq(users.password, input.password)))
    .limit(1);

  if (!user) {
    throw new AppError(ErrorCodes.UNAUTHORIZED, "用户名或密码错误");
  }

  const token = jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      department: user.department,
    },
  };
};

export const verifyToken = (token: string): AuthUser => {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    return decoded;
  } catch (error) {
    throw new AppError(ErrorCodes.UNAUTHORIZED, "无效的认证令牌");
  }
};

export const getUserById = async (id: string) => {
  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      department: users.department,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  return user;
};
