export enum ErrorCode {
  SUCCESS = 0,
  INTERNAL_ERROR = 1000,
  VALIDATION_ERROR = 1001,
  UNAUTHORIZED = 1002,
  FORBIDDEN = 1003,
  NOT_FOUND = 1004,
  CONFLICT = 1005,
  RATE_LIMIT_EXCEEDED = 1006,

  PATIENT_NOT_FOUND = 2001,
  PATIENT_ALREADY_EXISTS = 2002,
  PATIENT_PHONE_REQUIRED = 2003,

  FOLLOWUP_NOT_FOUND = 3001,
  FOLLOWUP_INVALID_STATUS = 3002,
  FOLLOWUP_TIME_CONFLICT = 3003,

  TEMPLATE_NOT_FOUND = 4001,
  TEMPLATE_VERSION_EXISTS = 4002,
  TEMPLATE_VARIABLE_MISSING = 4003,
  TEMPLATE_RENDER_FAILED = 4004,

  NOTIFICATION_NOT_FOUND = 5001,
  NOTIFICATION_DUPLICATE_IDEMPOTENCY = 5002,
  NOTIFICATION_ALREADY_SENT = 5003,
  NOTIFICATION_CANNOT_RECALL = 5004,
  NOTIFICATION_IN_SILENT_PERIOD = 5005,
  NOTIFICATION_RETRY_EXHAUSTED = 5006,

  RECEIPT_NOT_FOUND = 6001,
  RECEIPT_ALREADY_PROCESSED = 6002,

  SILENT_RULE_NOT_FOUND = 7001,
  SILENT_RULE_OVERLAP = 7002,

  FREQUENCY_CONTROL_NOT_FOUND = 8001,
  FREQUENCY_LIMIT_EXCEEDED = 8002,
}

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly details?: Record<string, any>;

  constructor(code: ErrorCode, message: string, details?: Record<string, any>) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = 'AppError';
  }

  public toJSON() {
    return {
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

export function createError(code: ErrorCode, message: string, details?: Record<string, any>): AppError {
  return new AppError(code, message, details);
}

export const errorMessages: Record<ErrorCode, string> = {
  [ErrorCode.SUCCESS]: '成功',
  [ErrorCode.INTERNAL_ERROR]: '服务器内部错误',
  [ErrorCode.VALIDATION_ERROR]: '参数验证失败',
  [ErrorCode.UNAUTHORIZED]: '未授权',
  [ErrorCode.FORBIDDEN]: '无权限',
  [ErrorCode.NOT_FOUND]: '资源不存在',
  [ErrorCode.CONFLICT]: '资源冲突',
  [ErrorCode.RATE_LIMIT_EXCEEDED]: '请求频率超限',

  [ErrorCode.PATIENT_NOT_FOUND]: '患者不存在',
  [ErrorCode.PATIENT_ALREADY_EXISTS]: '患者已存在',
  [ErrorCode.PATIENT_PHONE_REQUIRED]: '手机号必填',

  [ErrorCode.FOLLOWUP_NOT_FOUND]: '跟进计划不存在',
  [ErrorCode.FOLLOWUP_INVALID_STATUS]: '跟进计划状态无效',
  [ErrorCode.FOLLOWUP_TIME_CONFLICT]: '跟进计划时间冲突',

  [ErrorCode.TEMPLATE_NOT_FOUND]: '模板不存在',
  [ErrorCode.TEMPLATE_VERSION_EXISTS]: '模板版本已存在',
  [ErrorCode.TEMPLATE_VARIABLE_MISSING]: '模板变量缺失',
  [ErrorCode.TEMPLATE_RENDER_FAILED]: '模板渲染失败',

  [ErrorCode.NOTIFICATION_NOT_FOUND]: '通知不存在',
  [ErrorCode.NOTIFICATION_DUPLICATE_IDEMPOTENCY]: '幂等键重复',
  [ErrorCode.NOTIFICATION_ALREADY_SENT]: '通知已发送',
  [ErrorCode.NOTIFICATION_CANNOT_RECALL]: '通知无法撤回',
  [ErrorCode.NOTIFICATION_IN_SILENT_PERIOD]: '处于静默期',
  [ErrorCode.NOTIFICATION_RETRY_EXHAUSTED]: '重试次数已用尽',

  [ErrorCode.RECEIPT_NOT_FOUND]: '回执不存在',
  [ErrorCode.RECEIPT_ALREADY_PROCESSED]: '回执已处理',

  [ErrorCode.SILENT_RULE_NOT_FOUND]: '静默规则不存在',
  [ErrorCode.SILENT_RULE_OVERLAP]: '静默规则重叠',

  [ErrorCode.FREQUENCY_CONTROL_NOT_FOUND]: '频控策略不存在',
  [ErrorCode.FREQUENCY_LIMIT_EXCEEDED]: '发送频率超限',
};
