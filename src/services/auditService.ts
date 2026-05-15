import { v4 as uuidv4 } from "uuid";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../db";
import { auditLogs } from "../db/schema";

export const logAction = async (
  userId: string | undefined,
  userName: string | undefined,
  action: string,
  resourceType: string,
  resourceId: string | undefined,
  details?: string,
  ipAddress?: string,
  userAgent?: string
) => {
  const id = uuidv4();
  const now = Date.now();

  await db.insert(auditLogs).values({
    id,
    userId,
    userName,
    action,
    resourceType,
    resourceId,
    details: details || null,
    ipAddress: ipAddress || null,
    userAgent: userAgent || null,
    createdAt: now,
  });

  return { id };
};

export const getAuditLogs = async (
  page: number = 1,
  pageSize: number = 50,
  filters?: {
    userId?: string;
    action?: string;
    resourceType?: string;
  }
) => {
  const offset = (page - 1) * pageSize;
  const conditions = [];

  if (filters?.userId) {
    conditions.push(eq(auditLogs.userId, filters.userId));
  }
  if (filters?.action) {
    conditions.push(eq(auditLogs.action, filters.action));
  }
  if (filters?.resourceType) {
    conditions.push(eq(auditLogs.resourceType, filters.resourceType));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult, data] = await Promise.all([
    db.select({ total: auditLogs.id }).from(auditLogs).where(where),
    db.select()
      .from(auditLogs)
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset(offset),
  ]);

  return {
    data,
    pagination: {
      page,
      pageSize,
      total: countResult.length,
      totalPages: Math.ceil(countResult.length / pageSize),
    },
  };
};
