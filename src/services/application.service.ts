import { db } from '../db/index.js';
import { applications, attachments, statusHistory, queueItems } from '../db/schema.js';
import { v4 as uuidv4 } from 'uuid';
import { eq, and, desc, like, or, count, isNotNull } from 'drizzle-orm';
import type { ApplicationStatus, CreateApplicationRequest } from '../types/index.js';
import { ErrorCode } from '../types/index.js';
import { AuditService } from './audit.service.js';

export class ApplicationService {
  static async create(params: CreateApplicationRequest & { createdBy: string; userName: string }) {
    if (params.idempotencyKey) {
      const existing = await db
        .select()
        .from(applications)
        .where(eq(applications.idempotencyKey, params.idempotencyKey))
        .limit(1);

      if (existing.length > 0) {
        return {
          isDuplicate: true,
          application: existing[0],
        };
      }
    }

    const applicationId = uuidv4();
    const applicationNo = `MD-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

    const newApplication = {
      id: applicationId,
      applicationNo,
      deviceName: params.deviceName,
      deviceType: params.deviceType,
      applicant: params.applicant,
      sourceChannel: params.sourceChannel,
      status: 'DRAFT' as ApplicationStatus,
      priority: 0,
      riskLevel: 'MEDIUM' as const,
      createdBy: params.createdBy,
      idempotencyKey: params.idempotencyKey,
    };

    await db.insert(applications).values(newApplication);

    if (params.attachments && params.attachments.length > 0) {
      const attachmentRecords = params.attachments.map((att) => ({
        id: uuidv4(),
        applicationId,
        fileName: att.fileName,
        fileType: att.fileType,
        fileSize: att.fileSize,
        fileUrl: att.fileUrl,
        category: att.category,
        uploadedBy: params.createdBy,
      }));

      await db.insert(attachments).values(attachmentRecords);
    }

    await AuditService.createLog({
      action: 'APPLICATION_CREATED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId: params.createdBy,
      userName: params.userName,
      details: { applicationNo, deviceName: params.deviceName },
    });

    const createdApp = await this.getById(applicationId);
    return { isDuplicate: false, application: createdApp };
  }

  static async submit(applicationId: string, userId: string, userName: string) {
    const application = await this.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    if (application.status !== 'DRAFT' && application.status !== 'REJECTED') {
      throw new Error(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    const newStatus = application.status === 'REJECTED' ? 'RE_SUBMITTED' : 'SUBMITTED';

    await this.updateStatus(applicationId, newStatus, userId, userName, '提交申请');

    await db
      .update(applications)
      .set({ submittedAt: Math.floor(Date.now() / 1000) })
      .where(eq(applications.id, applicationId));

    await QueueService.addToQueue(applicationId, 'default', userId, userName);

    return this.getById(applicationId);
  }

  static async getById(id: string) {
    const results = await db.select().from(applications).where(eq(applications.id, id)).limit(1);
    return results[0] || null;
  }

  static async getByNo(applicationNo: string) {
    const results = await db
      .select()
      .from(applications)
      .where(eq(applications.applicationNo, applicationNo))
      .limit(1);
    return results[0] || null;
  }

  static async list(params: {
    page: number;
    pageSize: number;
    status?: ApplicationStatus;
    riskLevel?: string;
    applicant?: string;
    keyword?: string;
  }) {
    let whereConditions: any[] = [];

    if (params.status) {
      whereConditions.push(eq(applications.status, params.status));
    }
    if (params.riskLevel) {
      whereConditions.push(eq(applications.riskLevel, params.riskLevel as any));
    }
    if (params.applicant) {
      whereConditions.push(eq(applications.applicant, params.applicant));
    }
    if (params.keyword) {
      whereConditions.push(
        or(
          like(applications.deviceName, `%${params.keyword}%`),
          like(applications.applicationNo, `%${params.keyword}%`),
          like(applications.applicant, `%${params.keyword}%`)
        )
      );
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const totalQuery = await db
      .select({ value: count() })
      .from(applications)
      .where(whereClause);

    const total = totalQuery[0].value;

    const data = await db
      .select()
      .from(applications)
      .where(whereClause)
      .orderBy(desc(applications.priority), desc(applications.createdAt))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize);

    return { data, total, page: params.page, pageSize: params.pageSize };
  }

  static async getAttachments(applicationId: string) {
    return db
      .select()
      .from(attachments)
      .where(eq(attachments.applicationId, applicationId))
      .orderBy(desc(attachments.uploadedAt));
  }

  static async updateStatus(
    applicationId: string,
    newStatus: ApplicationStatus,
    userId: string,
    userName: string,
    reason?: string
  ) {
    const application = await this.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await db
      .update(applications)
      .set({
        status: newStatus,
        updatedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(applications.id, applicationId));

    await db.insert(statusHistory).values({
      id: uuidv4(),
      applicationId,
      fromStatus: application.status,
      toStatus: newStatus,
      changedBy: userId,
      changedAt: Math.floor(Date.now() / 1000),
      reason,
    });

    await AuditService.createLog({
      action: 'STATUS_CHANGED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId,
      userName,
      details: { from: application.status, to: newStatus, reason },
    });
  }

  static async getStatusHistory(applicationId: string) {
    return db
      .select()
      .from(statusHistory)
      .where(eq(statusHistory.applicationId, applicationId))
      .orderBy(desc(statusHistory.changedAt));
  }

  static async batchUpdateStatus(
    applicationIds: string[],
    newStatus: ApplicationStatus,
    userId: string,
    userName: string,
    reason?: string
  ) {
    const results = [];
    for (const id of applicationIds) {
      try {
        await this.updateStatus(id, newStatus, userId, userName, reason);
        results.push({ id, success: true });
      } catch (error) {
        results.push({ id, success: false, error: (error as Error).message });
      }
    }
    return results;
  }
}

export class QueueService {
  static async addToQueue(
    applicationId: string,
    queueName: string,
    userId: string,
    userName: string
  ) {
    const application = await ApplicationService.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    const existing = await db
      .select()
      .from(queueItems)
      .where(eq(queueItems.applicationId, applicationId))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(queueItems).values({
        id: uuidv4(),
        applicationId,
        queueName,
        status: 'PENDING',
        priority: application.priority,
      });

      await AuditService.createLog({
        action: 'ADDED_TO_QUEUE',
        resourceType: 'QUEUE',
        resourceId: applicationId,
        userId,
        userName,
        details: { queueName },
      });
    }
  }

  static async claim(applicationId: string, reviewerId: string, reviewerName: string) {
    const item = await db
      .select()
      .from(queueItems)
      .where(eq(queueItems.applicationId, applicationId))
      .limit(1);

    if (!item[0]) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    if (item[0].status === 'CLAIMED' && item[0].claimedBy !== reviewerId) {
      throw new Error(ErrorCode.QUEUE_ITEM_ALREADY_CLAIMED);
    }

    await db
      .update(queueItems)
      .set({
        status: 'CLAIMED',
        claimedBy: reviewerId,
        claimedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(queueItems.applicationId, applicationId));

    await ApplicationService.updateStatus(
      applicationId,
      'UNDER_REVIEW',
      reviewerId,
      reviewerName,
      '审核员领取任务'
    );

    await db
      .update(applications)
      .set({ assignedTo: reviewerId })
      .where(eq(applications.id, applicationId));

    return db.select().from(queueItems).where(eq(queueItems.applicationId, applicationId)).limit(1);
  }

  static async release(applicationId: string, reviewerId: string, reviewerName: string) {
    const item = await db
      .select()
      .from(queueItems)
      .where(eq(queueItems.applicationId, applicationId))
      .limit(1);

    if (!item[0]) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await db
      .update(queueItems)
      .set({
        status: 'PENDING',
        claimedBy: null,
        claimedAt: null,
      })
      .where(eq(queueItems.applicationId, applicationId));

    await ApplicationService.updateStatus(
      applicationId,
      'PENDING_REVIEW',
      reviewerId,
      reviewerName,
      '审核员释放任务'
    );

    await db
      .update(applications)
      .set({ assignedTo: null })
      .where(eq(applications.id, applicationId));
  }

  static async listQueue(queueName: string, params: {
    page: number;
    pageSize: number;
    status?: string;
  }) {
    let whereConditions: any[] = [eq(queueItems.queueName, queueName)];

    if (params.status) {
      whereConditions.push(eq(queueItems.status, params.status as any));
    }

    const whereClause = and(...whereConditions);

    const totalQuery = await db
      .select({ value: count() })
      .from(queueItems)
      .where(whereClause);

    const total = totalQuery[0].value;

    const data = await db
      .select()
      .from(queueItems)
      .where(whereClause)
      .orderBy(desc(queueItems.priority), desc(queueItems.createdAt))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize);

    return { data, total, page: params.page, pageSize: params.pageSize };
  }
}
