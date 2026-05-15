import { prisma } from './prisma';
import { AuditActionType } from '../types/common';

interface AuditLogOptions {
  userId: string;
  action: AuditActionType;
  entityType: string;
  entityId: string;
  applicationId?: string;
  oldValue?: unknown;
  newValue?: unknown;
  ipAddress?: string;
  userAgent?: string;
}

export async function createAuditLog(options: AuditLogOptions) {
  return prisma.auditLog.create({
    data: {
      userId: options.userId,
      action: options.action,
      entityType: options.entityType,
      entityId: options.entityId,
      applicationId: options.applicationId,
      oldValue: options.oldValue ? JSON.stringify(options.oldValue) : null,
      newValue: options.newValue ? JSON.stringify(options.newValue) : null,
      ipAddress: options.ipAddress,
      userAgent: options.userAgent,
    },
  });
}

export function getRequestMetadata(request: { ip?: string; headers?: { 'user-agent'?: string } }) {
  return {
    ipAddress: request.ip,
    userAgent: request.headers?.['user-agent'],
  };
}
