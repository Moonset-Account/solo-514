export enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  DUPLICATE_SUBMISSION = 'DUPLICATE_SUBMISSION',
  QUEUE_LOCKED = 'QUEUE_LOCKED',
  RULE_ENGINE_ERROR = 'RULE_ENGINE_ERROR'
}

export class AppError extends Error {
  public readonly errorCode: ErrorCode;
  public readonly httpCode: number;
  public readonly details?: any;

  constructor(errorCode: ErrorCode, message: string, httpCode: number, details?: any) {
    super(message);
    this.errorCode = errorCode;
    this.httpCode = httpCode;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const ValidationError = (message: string, details?: any) =>
  new AppError(ErrorCode.VALIDATION_ERROR, message, 400, details);

export const UnauthorizedError = (message: string = '未授权访问') =>
  new AppError(ErrorCode.UNAUTHORIZED, message, 401);

export const ForbiddenError = (message: string = '权限不足') =>
  new AppError(ErrorCode.FORBIDDEN, message, 403);

export const NotFoundError = (message: string = '资源不存在') =>
  new AppError(ErrorCode.NOT_FOUND, message, 404);

export const ConflictError = (message: string) =>
  new AppError(ErrorCode.CONFLICT, message, 409);

export const InvalidStatusTransitionError = (message: string) =>
  new AppError(ErrorCode.INVALID_STATUS_TRANSITION, message, 400);

export const DuplicateSubmissionError = (message: string) =>
  new AppError(ErrorCode.DUPLICATE_SUBMISSION, message, 409);

export const QueueLockedError = (message: string = '队列已被锁定') =>
  new AppError(ErrorCode.QUEUE_LOCKED, message, 409);