import { Context, Next } from 'koa';
import { z } from 'zod';
import { createError } from '../utils/errors';

export function validateBody<T extends z.ZodTypeAny>(schema: T) {
  return async (ctx: Context, next: Next) => {
    const result = schema.safeParse(ctx.request.body);
    
    if (!result.success) {
      const errors = result.error.issues.reduce((acc, issue) => {
        const path = issue.path.join('.');
        acc[path] = issue.message;
        return acc;
      }, {} as Record<string, string>);
      
      throw createError.validation('请求体验证失败', errors);
    }
    
    ctx.request.body = result.data;
    await next();
  };
}

export function validateQuery<T extends z.ZodTypeAny>(schema: T) {
  return async (ctx: Context, next: Next) => {
    const result = schema.safeParse(ctx.query);
    
    if (!result.success) {
      const errors = result.error.issues.reduce((acc, issue) => {
        const path = issue.path.join('.');
        acc[path] = issue.message;
        return acc;
      }, {} as Record<string, string>);
      
      throw createError.validation('查询参数验证失败', errors);
    }
    
    ctx.query = result.data;
    await next();
  };
}
