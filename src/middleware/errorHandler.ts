import { Context, Next } from "koa";
import { AppError, ErrorCodes } from "../utils/errorCodes";

const getHttpStatusCode = (errorCode: number): number => {
  switch (errorCode) {
    case ErrorCodes.UNAUTHORIZED.code:
      return 401;
    case ErrorCodes.FORBIDDEN.code:
      return 403;
    case ErrorCodes.NOT_FOUND.code:
      return 404;
    case ErrorCodes.DUPLICATE_SUBMISSION.code:
      return 409;
    default:
      return errorCode >= 50000 ? 500 : 400;
  }
};

export const errorHandler = async (ctx: Context, next: Next) => {
  try {
    await next();
  } catch (err) {
    if (err instanceof AppError) {
      ctx.status = getHttpStatusCode(err.code);
      ctx.body = {
        code: err.code,
        message: err.message,
        details: err.details,
      };
    } else if (err instanceof Error) {
      ctx.status = 500;
      ctx.body = {
        code: ErrorCodes.INTERNAL_ERROR.code,
        message: err.message,
      };
    } else {
      ctx.status = 500;
      ctx.body = {
        code: ErrorCodes.INTERNAL_ERROR.code,
        message: ErrorCodes.INTERNAL_ERROR.message,
      };
    }
  }
};
