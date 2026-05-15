import { db } from '../db/index.js';
import { reviewComments, queueItems, applications } from '../db/schema.js';
import { v4 as uuidv4 } from 'uuid';
import { eq, and, desc } from 'drizzle-orm';
import { ApplicationService } from './application.service.js';
import { ErrorCode } from '../types/index.js';
import { AuditService } from './audit.service.js';

export class ReviewService {
  static async approve(applicationId: string, reviewerId: string, reviewerName: string, comment?: string) {
    const application = await ApplicationService.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    if (application.status !== 'UNDER_REVIEW') {
      throw new Error(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    await ApplicationService.updateStatus(
      applicationId,
      'APPROVED',
      reviewerId,
      reviewerName,
      '审核通过'
    );

    if (comment) {
      await this.addComment(
        applicationId,
        reviewerId,
        reviewerName,
        { commentType: 'APPROVAL', content: comment }
      );
    }

    await db
      .update(queueItems)
      .set({
        status: 'COMPLETED',
        completedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(queueItems.applicationId, applicationId));

    await AuditService.createLog({
      action: 'APPLICATION_APPROVED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId: reviewerId,
      userName: reviewerName,
      details: { comment },
    });

    return ApplicationService.getById(applicationId);
  }

  static async reject(applicationId: string, reviewerId: string, reviewerName: string, reason: string) {
    const application = await ApplicationService.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    if (application.status !== 'UNDER_REVIEW') {
      throw new Error(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    await ApplicationService.updateStatus(
      applicationId,
      'REJECTED',
      reviewerId,
      reviewerName,
      `审核驳回: ${reason}`
    );

    await this.addComment(
      applicationId,
      reviewerId,
      reviewerName,
      { commentType: 'REJECTION', content: reason }
    );

    await db
      .update(queueItems)
      .set({
        status: 'PENDING',
        claimedBy: null,
        claimedAt: null,
      })
      .where(eq(queueItems.applicationId, applicationId));

    await db
      .update(applications)
      .set({ assignedTo: null })
      .where(eq(applications.id, applicationId));

    await AuditService.createLog({
      action: 'APPLICATION_REJECTED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId: reviewerId,
      userName: reviewerName,
      details: { reason },
    });

    return ApplicationService.getById(applicationId);
  }

  static async requestInformation(
    applicationId: string,
    reviewerId: string,
    reviewerName: string,
    request: string
  ) {
    const application = await ApplicationService.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await this.addComment(
      applicationId,
      reviewerId,
      reviewerName,
      { commentType: 'REQUEST_INFO', content: request }
    );

    await AuditService.createLog({
      action: 'INFO_REQUESTED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId: reviewerId,
      userName: reviewerName,
      details: { request },
    });

    return ApplicationService.getById(applicationId);
  }

  static async addComment(
    applicationId: string,
    reviewerId: string,
    reviewerName: string,
    params: { commentType: string; content: string; parentId?: string }
  ) {
    const commentId = uuidv4();

    await db.insert(reviewComments).values({
      id: commentId,
      applicationId,
      reviewerId,
      reviewerName,
      commentType: params.commentType,
      content: params.content,
      status: 'OPEN',
      parentId: params.parentId,
      createdAt: Math.floor(Date.now() / 1000),
    });

    return commentId;
  }

  static async getComments(applicationId: string, parentId?: string) {
    let whereConditions: any[] = [eq(reviewComments.applicationId, applicationId)];
    
    if (parentId) {
      whereConditions.push(eq(reviewComments.parentId, parentId));
    } else {
      whereConditions.push(eq(reviewComments.parentId, null));
    }

    return db
      .select()
      .from(reviewComments)
      .where(and(...whereConditions))
      .orderBy(desc(reviewComments.createdAt));
  }

  static async closeComment(commentId: string, userId: string, userName: string) {
    const comment = await db
      .select()
      .from(reviewComments)
      .where(eq(reviewComments.id, commentId))
      .limit(1);

    if (!comment[0]) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await db
      .update(reviewComments)
      .set({
        status: 'CLOSED',
      })
      .where(eq(reviewComments.id, commentId));

    await AuditService.createLog({
      action: 'COMMENT_CLOSED',
      resourceType: 'REVIEW_COMMENT',
      resourceId: commentId,
      userId,
      userName,
      details: { applicationId: comment[0].applicationId },
    });
  }

  static async markCommentAsAddressed(commentId: string, userId: string, userName: string) {
    const comment = await db
      .select()
      .from(reviewComments)
      .where(eq(reviewComments.id, commentId))
      .limit(1);

    if (!comment[0]) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await db
      .update(reviewComments)
      .set({
        status: 'ADDRESSED',
        addressedAt: Math.floor(Date.now() / 1000),
      })
      .where(eq(reviewComments.id, commentId));

    await AuditService.createLog({
      action: 'COMMENT_ADDRESSED',
      resourceType: 'REVIEW_COMMENT',
      resourceId: commentId,
      userId,
      userName,
      details: { applicationId: comment[0].applicationId },
    });
  }

  static async replyToComment(
    parentId: string,
    userId: string,
    userName: string,
    content: string
  ) {
    const parentComment = await db
      .select()
      .from(reviewComments)
      .where(eq(reviewComments.id, parentId))
      .limit(1);

    if (!parentComment[0]) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    const replyId = uuidv4();

    await db.insert(reviewComments).values({
      id: replyId,
      applicationId: parentComment[0].applicationId,
      reviewerId: userId,
      reviewerName: userName,
      commentType: 'CORRECTION',
      content,
      status: 'OPEN',
      parentId,
      createdAt: Math.floor(Date.now() / 1000),
    });

    await this.markCommentAsAddressed(parentId, userId, userName);

    await AuditService.createLog({
      action: 'COMMENT_REPLIED',
      resourceType: 'REVIEW_COMMENT',
      resourceId: replyId,
      userId,
      userName,
      details: { parentId, applicationId: parentComment[0].applicationId },
    });

    return replyId;
  }
}
