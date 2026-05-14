import { Context, Next } from 'koa';
import { AppError } from '../utils/errors';
import { error } from '../utils/response';

export async function errorHandler(ctx: Context, next: Next) {
  try {
    await next();
    
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = error('NOT_FOUND', '接口不存在');
    }
  } catch (err) {
    console.error('Error:', err);
    
    if (err instanceof AppError) {
      ctx.status = err.statusCode;
      ctx.body = error(err.code, err.message, err.details);
    } else if (err instanceof Error) {
      ctx.status = 500;
      ctx.body = error('INTERNAL_ERROR', err.message);
    } else {
      ctx.status = 500;
      ctx.body = error('INTERNAL_ERROR', '未知错误');
    }
  }
}
