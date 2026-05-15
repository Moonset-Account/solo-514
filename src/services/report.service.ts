import { db } from '../db/index.js';
import { applications, auditLogs } from '../db/schema.js';
import { eq, and, gte, lte, count, desc } from 'drizzle-orm';
import type { StatisticsReport } from '../types/index.js';

export class ReportService {
  static async getStatistics(): Promise<StatisticsReport> {
    const allApplications = await db.select().from(applications);

    const applicationsByStatus: Record<string, number> = {};
    const applicationsByRiskLevel: Record<string, number> = {};

    for (const app of allApplications) {
      applicationsByStatus[app.status] = (applicationsByStatus[app.status] || 0) + 1;
      applicationsByRiskLevel[app.riskLevel] = (applicationsByRiskLevel[app.riskLevel] || 0) + 1;
    }

    const pendingQueueCount = applicationsByStatus['PENDING_REVIEW'] || 0;

    const completedToday = allApplications.filter(
      (app) => app.status === 'APPROVED'
    ).length;

    return {
      totalApplications: allApplications.length,
      applicationsByStatus: applicationsByStatus as any,
      applicationsByRiskLevel: applicationsByRiskLevel as any,
      averageReviewTime: 0,
      pendingQueueCount,
      completedToday,
    };
  }

  static async getAuditLogs(filters: {
    startDate?: Date;
    endDate?: Date;
    userId?: string;
    action?: string;
    resourceType?: string;
  } = {}) {
    let whereConditions: any[] = [];

    if (filters.startDate) {
      whereConditions.push(gte(auditLogs.createdAt, Math.floor(filters.startDate.getTime() / 1000)));
    }
    if (filters.endDate) {
      whereConditions.push(lte(auditLogs.createdAt, Math.floor(filters.endDate.getTime() / 1000)));
    }
    if (filters.userId) {
      whereConditions.push(eq(auditLogs.userId, filters.userId));
    }
    if (filters.action) {
      whereConditions.push(eq(auditLogs.action, filters.action));
    }
    if (filters.resourceType) {
      whereConditions.push(eq(auditLogs.resourceType, filters.resourceType));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    return db
      .select()
      .from(auditLogs)
      .where(whereClause)
      .orderBy(desc(auditLogs.createdAt));
  }

  static async exportApplications(filters: {
    status?: string;
    riskLevel?: string;
    startDate?: Date;
    endDate?: Date;
  } = {}) {
    let whereConditions: any[] = [];

    if (filters.status) {
      whereConditions.push(eq(applications.status, filters.status as any));
    }
    if (filters.riskLevel) {
      whereConditions.push(eq(applications.riskLevel, filters.riskLevel as any));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const data = await db
      .select({
        id: applications.id,
        applicationNo: applications.applicationNo,
        deviceName: applications.deviceName,
        deviceType: applications.deviceType,
        applicant: applications.applicant,
        sourceChannel: applications.sourceChannel,
        status: applications.status,
        riskLevel: applications.riskLevel,
        priority: applications.priority,
        submittedAt: applications.submittedAt,
        createdAt: applications.createdAt,
      })
      .from(applications)
      .where(whereClause)
      .orderBy(desc(applications.createdAt));

    return data.map((item) => ({
      ...item,
      submittedAt: item.submittedAt ? new Date((item.submittedAt as number) * 1000).toISOString() : null,
      createdAt: item.createdAt ? new Date((item.createdAt as number) * 1000).toISOString() : null,
    }));
  }
}
