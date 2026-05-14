import prisma from './prisma';
import { Request } from 'express';

export interface AuditLogParams {
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  oldValue?: any;
  newValue?: any;
  ipAddress?: string;
  userAgent?: string;
}

export async function logAudit(params: AuditLogParams) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        oldValue: params.oldValue,
        newValue: params.newValue,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
  }
}

export function logAuditFromRequest(
  req: Request,
  action: string,
  resourceType: string,
  options: Partial<AuditLogParams> = {}
) {
  const userId = req.user?.userId;
  const ipAddress = req.ip || (req.socket && req.socket.remoteAddress);
  const userAgent = req.get('User-Agent');

  return logAudit({
    userId,
    action,
    resourceType,
    ipAddress,
    userAgent,
    ...options,
  });
}
