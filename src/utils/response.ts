import { Context } from 'koa';

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function success<T>(data: T, pagination?: ApiResponse['pagination']): ApiResponse<T> {
  return {
    success: true,
    data,
    pagination,
  };
}

export function error(code: string, message: string, details?: Record<string, unknown>): ApiResponse {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
  };
}

export function sendSuccess<T>(ctx: Context, data: T, pagination?: ApiResponse['pagination'], status: number = 200) {
  ctx.status = status;
  ctx.body = success(data, pagination);
}

export function sendError(ctx: Context, code: string, message: string, status: number = 400, details?: Record<string, unknown>) {
  ctx.status = status;
  ctx.body = error(code, message, details);
}
