import { Response } from 'express';
import { ErrorCodes, ErrorMessages } from './errorCodes';

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T | null;
  timestamp: number;
  requestId?: string;
}

export function success<T>(data: T, message?: string): ApiResponse<T> {
  return {
    code: ErrorCodes.SUCCESS,
    message: message || ErrorMessages[ErrorCodes.SUCCESS],
    data,
    timestamp: Date.now(),
  };
}

export function error(code: number, message?: string, data?: any): ApiResponse {
  return {
    code,
    message: message || ErrorMessages[code] || '未知错误',
    data: data || null,
    timestamp: Date.now(),
  };
}

export function sendSuccess<T>(res: Response, data: T, message?: string, statusCode = 200) {
  return res.status(statusCode).json(success(data, message));
}

export function sendError(res: Response, code: number, message?: string, statusCode = 400) {
  return res.status(statusCode).json(error(code, message));
}

export function sendSystemError(res: Response, err: any) {
  console.error('System Error:', err);
  return res.status(500).json(error(ErrorCodes.SYSTEM_ERROR, err?.message));
}
