import Router from 'koa-router';
import { z } from 'zod';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { signToken } from '../utils/jwt';
import { validateBody } from '../middleware/validateRequest';
import { sendSuccess } from '../utils/response';
import { createError } from '../utils/errors';

const router = new Router({ prefix: '/api/auth' });

const loginSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(1, '密码不能为空'),
});

router.post('/login', validateBody(loginSchema), async (ctx) => {
  const { username, password } = ctx.request.body as z.infer<typeof loginSchema>;

  const user = await db.select().from(users).where(eq(users.username, username)).get();

  if (!user || user.password !== password) {
    throw createError.unauthorized('用户名或密码错误');
  }

  const token = signToken({
    userId: user.id,
    username: user.username,
    role: user.role,
  });

  sendSuccess(ctx, {
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      email: user.email,
      phone: user.phone,
    },
  });
});

router.get('/me', async (ctx) => {
  const authHeader = ctx.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError.unauthorized('未登录');
  }

  const token = authHeader.substring(7);
  try {
    const { verifyToken } = await import('../utils/jwt');
    const payload = verifyToken(token);
    
    const user = await db.select().from(users).where(eq(users.id, payload.userId)).get();
    if (!user) {
      throw createError.unauthorized('用户不存在');
    }

    sendSuccess(ctx, {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      email: user.email,
      phone: user.phone,
    });
  } catch (err) {
    throw createError.unauthorized('令牌无效或已过期');
  }
});

export default router;
