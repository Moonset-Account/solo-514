import { Context } from "koa";
import { z } from "zod";
import { login } from "../services/authService";

const loginSchema = z.object({
  username: z.string().min(1, "用户名不能为空"),
  password: z.string().min(1, "密码不能为空"),
});

export const loginHandler = async (ctx: Context) => {
  const input = loginSchema.parse(ctx.request.body);
  const result = await login(input);
  ctx.body = { success: true, data: result };
};

export const getCurrentUserHandler = async (ctx: Context) => {
  ctx.body = { success: true, data: ctx.state.user };
};
