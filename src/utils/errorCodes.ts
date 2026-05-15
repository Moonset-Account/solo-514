export const ErrorCodes = {
  SUCCESS: { code: 0, message: "成功" },
  PARAM_ERROR: { code: 10001, message: "参数错误" },
  UNAUTHORIZED: { code: 10002, message: "未授权" },
  FORBIDDEN: { code: 10003, message: "权限不足" },
  NOT_FOUND: { code: 10004, message: "资源不存在" },
  DUPLICATE_SUBMISSION: { code: 10005, message: "重复提交" },
  INVALID_STATUS_TRANSITION: { code: 10006, message: "无效的状态流转" },
  APPLICATION_ALREADY_CLAIMED: { code: 10007, message: "申请已被领取" },
  APPLICATION_NOT_CLAIMED: { code: 10008, message: "申请未被领取" },
  INTERNAL_ERROR: { code: 50000, message: "系统内部错误" },
};

export class AppError extends Error {
  public code: number;
  public details?: any;

  constructor(errorInfo: { code: number; message: string }, details?: any) {
    super(errorInfo.message);
    this.code = errorInfo.code;
    this.details = details;
    this.name = "AppError";
  }
}
