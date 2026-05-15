import { db } from '../db/index.js';
import { auditLogs } from '../db/schema.js';
import { v4 as uuidv4 } from 'uuid';
import { eq, and, desc, gte, lte } from 'drizzle-orm';

export class AuditService {
  static async createLog(params: {
    action: string;
    resourceType: string;
    resourceId: string;
    userId: string;
    userName: string;
    details?: any;
    ipAddress?: string;
  }) {
    const log = {
      id: uuidv4(),
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      userId: params.userId,
      userName: params.userName,
      details: params.details ? JSON.stringify(params.details) : null,
      ipAddress: params.ipAddress,
      createdAt: Math.floor(Date.now() / 1000),
    };

    await db.insert(auditLogs).values(log);
    return log;
  }

  static async getLogs(filters: {
    resourceType?: string;
    action?: string;
    userId?: string;
    startDate?: Date;
    endDate?: Date;
  } = {}) {
    const conditions = [];

    if (filters.resourceType) {
      conditions.push(eq(auditLogs.resourceType, filters.resourceType));
    }
    if (filters.action) {
      conditions.push(eq(auditLogs.action, filters.action));
    }
    if (filters.userId) {
      conditions.push(eq(auditLogs.userId, filters.userId));
    }
    if (filters.startDate) {
      conditions.push(gte(auditLogs.createdAt, Math.floor(filters.startDate.getTime() / 1000)));
    }
    if (filters.endDate) {
      conditions.push(lte(auditLogs.createdAt, Math.floor(filters.endDate.getTime() / 1000)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    return db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt));
  }
}
