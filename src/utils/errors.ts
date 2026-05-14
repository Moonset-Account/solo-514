export const ErrorCodes = {
  SUCCESS: 0,
  INVALID_REQUEST: 400001,
  UNAUTHORIZED: 401001,
  FORBIDDEN: 403001,
  NOT_FOUND: 404001,
  CONFLICT: 409001,
  IDEMPOTENT_KEY_EXISTS: 409002,
  VALIDATION_ERROR: 422001,
  INTERNAL_ERROR: 500001,
  DATABASE_ERROR: 500002,
  TEMPLATE_NOT_FOUND: 500101,
  TEMPLATE_NOT_ACTIVE: 500102,
  STUDENT_NOT_FOUND: 500201,
  FREQUENCY_LIMIT_EXCEEDED: 500301,
  SILENT_RULE_ACTIVE: 500302,
  MESSAGE_ALREADY_SENT: 500401,
  MESSAGE_CANNOT_RETRY: 500402,
};

export class AppError extends Error {
  code: number;
  statusCode: number;
  details?: any;

  constructor(code: number, message: string, statusCode: number = 400, details?: any) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.name = 'AppError';
  }
}

export function createErrorResponse(error: AppError | Error) {
  if (error instanceof AppError) {
    return {
      code: error.code,
      message: error.message,
      details: error.details,
      timestamp: new Date().toISOString(),
    };
  }
  return {
    code: ErrorCodes.INTERNAL_ERROR,
    message: 'Internal Server Error',
    timestamp: new Date().toISOString(),
  };
}
