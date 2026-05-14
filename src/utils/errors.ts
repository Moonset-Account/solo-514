export enum ErrorCode {
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  BAD_REQUEST = 'BAD_REQUEST',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  DUPLICATE_RESOURCE = 'DUPLICATE_RESOURCE',
  IDEMPOTENT_CONFLICT = 'IDEMPOTENT_CONFLICT',
  FREQUENCY_LIMIT_EXCEEDED = 'FREQUENCY_LIMIT_EXCEEDED',
  SILENCE_PERIOD = 'SILENCE_PERIOD',
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  NOTIFICATION_ALREADY_SENT = 'NOTIFICATION_ALREADY_SENT',
  NOTIFICATION_CANNOT_REVOKE = 'NOTIFICATION_CANNOT_REVOKE',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

export const createError = {
  unauthorized: (message = '未授权访问') =>
    new AppError(ErrorCode.UNAUTHORIZED, message, 401),
  forbidden: (message = '权限不足') =>
    new AppError(ErrorCode.FORBIDDEN, message, 403),
  notFound: (message = '资源不存在') =>
    new AppError(ErrorCode.NOT_FOUND, message, 404),
  badRequest: (message = '请求参数错误', details?: Record<string, unknown>) =>
    new AppError(ErrorCode.BAD_REQUEST, message, 400, details),
  validation: (message = '数据验证失败', details?: Record<string, unknown>) =>
    new AppError(ErrorCode.VALIDATION_ERROR, message, 400, details),
  duplicate: (message = '资源已存在') =>
    new AppError(ErrorCode.DUPLICATE_RESOURCE, message, 409),
  idempotentConflict: (message = '幂等性冲突') =>
    new AppError(ErrorCode.IDEMPOTENT_CONFLICT, message, 409),
  frequencyLimit: (message = '发送频率超限') =>
    new AppError(ErrorCode.FREQUENCY_LIMIT_EXCEEDED, message, 429),
  silencePeriod: (message = '静默时段，不允许发送') =>
    new AppError(ErrorCode.SILENCE_PERIOD, message, 429),
  templateNotFound: (message = '模板不存在') =>
    new AppError(ErrorCode.TEMPLATE_NOT_FOUND, message, 404),
  alreadySent: (message = '通知已发送') =>
    new AppError(ErrorCode.NOTIFICATION_ALREADY_SENT, message, 409),
  cannotRevoke: (message = '通知无法撤回') =>
    new AppError(ErrorCode.NOTIFICATION_CANNOT_REVOKE, message, 400),
  internal: (message = '内部服务器错误') =>
    new AppError(ErrorCode.INTERNAL_ERROR, message, 500),
};
