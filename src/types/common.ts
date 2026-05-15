export const ApplicationStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  SCREENING: 'SCREENING',
  PENDING_REVIEW: 'PENDING_REVIEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  RETURNED: 'RETURNED',
  CANCELLED: 'CANCELLED',
} as const;

export type ApplicationStatusType = keyof typeof ApplicationStatus;

export const UserRole = {
  ADMIN: 'ADMIN',
  REVIEWER: 'REVIEWER',
  SUBMITTER: 'SUBMITTER',
  VIEWER: 'VIEWER',
} as const;

export type UserRoleType = keyof typeof UserRole;

export const RiskLevel = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;

export type RiskLevelType = keyof typeof RiskLevel;

export const AuditAction = {
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  SUBMIT: 'SUBMIT',
  SCREEN: 'SCREEN',
  ASSIGN: 'ASSIGN',
  RELEASE: 'RELEASE',
  REVIEW: 'REVIEW',
  APPROVE: 'APPROVE',
  REJECT: 'REJECTED',
  RETURN: 'RETURNED',
  EXPORT: 'EXPORT',
  DOWNLOAD: 'DOWNLOAD',
} as const;

export type AuditActionType = keyof typeof AuditAction;

export const RuleType = {
  EDUCATION: 'EDUCATION',
  EMPLOYMENT: 'EMPLOYMENT',
  CRIMINAL: 'CRIMINAL',
  IDENTITY: 'IDENTITY',
  REFERENCE: 'REFERENCE',
  CUSTOM: 'CUSTOM',
} as const;

export type RuleTypeType = keyof typeof RuleType;
