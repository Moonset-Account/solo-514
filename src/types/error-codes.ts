export const ErrorCodes = {
  SUCCESS: '00000',

  VALIDATION_ERROR: 'A0001',
  PARAMS_MISSING: 'A0002',
  PARAMS_INVALID: 'A0003',

  AUTH_FAILED: 'B0001',
  TOKEN_EXPIRED: 'B0002',
  PERMISSION_DENIED: 'B0003',

  USER_NOT_FOUND: 'C0001',
  USER_ALREADY_EXISTS: 'C0002',

  APPLICATION_NOT_FOUND: 'D0001',
  APPLICATION_STATUS_INVALID: 'D0002',
  IDEMPOTENCY_KEY_DUPLICATE: 'D0003',

  CANDIDATE_NOT_FOUND: 'E0001',
  CANDIDATE_ALREADY_EXISTS: 'E0002',

  ATTACHMENT_NOT_FOUND: 'F0001',
  ATTACHMENT_TYPE_INVALID: 'F0002',

  RULE_NOT_FOUND: 'G0001',
  RULE_EXECUTION_FAILED: 'G0002',

  REVIEW_NOT_FOUND: 'H0001',
  REVIEW_STATUS_CONFLICT: 'H0002',

  QUEUE_EMPTY: 'I0001',
  QUEUE_ALREADY_CLAIMED: 'I0002',
  QUEUE_NOT_CLAIMED: 'I0003',

  EXPORT_FAILED: 'J0001',

  SYSTEM_ERROR: 'Z0001',
  DATABASE_ERROR: 'Z0002',
  EXTERNAL_SERVICE_ERROR: 'Z0003',
} as const;

export type ErrorCodeType = typeof ErrorCodes[keyof typeof ErrorCodes];

export const ErrorMessages: Record<ErrorCodeType, string> = {
  [ErrorCodes.SUCCESS]: '成功',

  [ErrorCodes.VALIDATION_ERROR]: '参数校验失败',
  [ErrorCodes.PARAMS_MISSING]: '缺少必要参数',
  [ErrorCodes.PARAMS_INVALID]: '参数格式错误',

  [ErrorCodes.AUTH_FAILED]: '认证失败',
  [ErrorCodes.TOKEN_EXPIRED]: '令牌已过期',
  [ErrorCodes.PERMISSION_DENIED]: '权限不足',

  [ErrorCodes.USER_NOT_FOUND]: '用户不存在',
  [ErrorCodes.USER_ALREADY_EXISTS]: '用户已存在',

  [ErrorCodes.APPLICATION_NOT_FOUND]: '申请记录不存在',
  [ErrorCodes.APPLICATION_STATUS_INVALID]: '申请状态不合法',
  [ErrorCodes.IDEMPOTENCY_KEY_DUPLICATE]: '幂等键重复',

  [ErrorCodes.CANDIDATE_NOT_FOUND]: '候选人不存在',
  [ErrorCodes.CANDIDATE_ALREADY_EXISTS]: '候选人已存在',

  [ErrorCodes.ATTACHMENT_NOT_FOUND]: '附件不存在',
  [ErrorCodes.ATTACHMENT_TYPE_INVALID]: '附件类型不支持',

  [ErrorCodes.RULE_NOT_FOUND]: '规则不存在',
  [ErrorCodes.RULE_EXECUTION_FAILED]: '规则执行失败',

  [ErrorCodes.REVIEW_NOT_FOUND]: '复核记录不存在',
  [ErrorCodes.REVIEW_STATUS_CONFLICT]: '复核状态冲突',

  [ErrorCodes.QUEUE_EMPTY]: '队列为空',
  [ErrorCodes.QUEUE_ALREADY_CLAIMED]: '任务已被领取',
  [ErrorCodes.QUEUE_NOT_CLAIMED]: '任务未被领取',

  [ErrorCodes.EXPORT_FAILED]: '导出失败',

  [ErrorCodes.SYSTEM_ERROR]: '系统内部错误',
  [ErrorCodes.DATABASE_ERROR]: '数据库错误',
  [ErrorCodes.EXTERNAL_SERVICE_ERROR]: '外部服务错误',
};
