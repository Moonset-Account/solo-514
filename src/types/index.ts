export type ApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'SCREENING' | 'PENDING_REVIEW' | 'UNDER_REVIEW' | 'REJECTED' | 'APPROVED' | 'RE_SUBMITTED';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type CommentType = 'REQUEST_INFO' | 'REJECTION' | 'APPROVAL' | 'NOTE' | 'CORRECTION';
export type CommentStatus = 'OPEN' | 'ADDRESSED' | 'CLOSED';
export type UserRole = 'APPLICANT' | 'REVIEWER' | 'ADMIN' | 'AUDITOR';

export enum ErrorCode {
  NOT_FOUND = 'NOT_FOUND',
  INVALID_INPUT = 'INVALID_INPUT',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  CONFLICT = 'CONFLICT',
  IDEMPOTENCY_KEY_EXISTS = 'IDEMPOTENCY_KEY_EXISTS',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  QUEUE_ITEM_ALREADY_CLAIMED = 'QUEUE_ITEM_ALREADY_CLAIMED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
}

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
}

export interface CreateApplicationRequest {
  deviceName: string;
  deviceType: string;
  applicant: string;
  sourceChannel: string;
  idempotencyKey?: string;
  attachments?: Array<{
    fileName: string;
    fileType: string;
    fileSize: number;
    fileUrl: string;
    category: string;
  }>;
}
