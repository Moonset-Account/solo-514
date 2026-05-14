import { Hono } from 'hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { db } from '../db';
import { eq } from 'drizzle-orm';
import { users, auditLogs } from '../db/schema';
import { generateToken } from '../middleware/auth';
import { AppError, ErrorCodes } from '../utils/errors';

const app = new Hono();

const loginSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(1, '密码不能为空'),
});

app.post(
  '/login',
  zValidator('json', loginSchema, (result, c) => {
    if (!result.success) {
      return c.json(
        {
          code: ErrorCodes.VALIDATION_ERROR,
          message: '参数验证失败',
          details: result.error.issues,
        },
        400
      );
    }
  }),
  async (c) => {
    const { username, password } = c.req.valid('json');
    const ip = c.req.header('x-forwarded-for') || c.req.header('remote-host') || 'unknown';

    const user = await db.select().from(users).where(eq(users.username, username)).get();

    if (!user || user.password !== password) {
      await db.insert(auditLogs).values({
        action: 'LOGIN_FAILED',
        module: 'AUTH',
        description: `登录失败: ${username}`,
        ipAddress: ip,
        createdAt: new Date().toISOString(),
      });
      throw new AppError(ErrorCodes.UNAUTHORIZED, '用户名或密码错误', 401);
    }

    const token = generateToken(user.id);

    await db.insert(auditLogs).values({
      action: 'LOGIN_SUCCESS',
      module: 'AUTH',
      description: `用户登录: ${username}`,
      userId: user.id,
      ipAddress: ip,
      createdAt: new Date().toISOString(),
    });

    return c.json({
      code: ErrorCodes.SUCCESS,
      message: '登录成功',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
        },
      },
    });
  }
);

app.post('/logout', async (c) => {
  return c.json({
    code: ErrorCodes.SUCCESS,
    message: '登出成功',
  });
});

export default app;
