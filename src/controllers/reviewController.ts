import { Response, NextFunction } from 'express';
import { TopicStatus, AuditAction, UserRole } from '../types/enums';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { NotFoundError, ValidationError, InvalidStatusTransitionError, QueueLockedError } from '../utils/errors';

export const claimTopic = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = topic.status as TopicStatus;
    if (topicStatus !== TopicStatus.SCREEN_PASSED) {
      throw InvalidStatusTransitionError('只能领取规则初筛通过的选题');
    }

    if (topic.lockedBy && topic.lockedAt) {
      const lockAge = Date.now() - new Date(topic.lockedAt).getTime();
      if (lockAge < 30 * 60 * 1000) {
        throw QueueLockedError('选题正在被其他人审核中');
      }
    }

    const updatedTopic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        status: TopicStatus.REVIEWING,
        lockedBy: req.user?.id,
        lockedAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.LOCKED,
        details: `领取选题进行审核`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: updatedTopic
    });
  } catch (error) {
    next(error);
  }
};

export const releaseTopic = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    if (topic.lockedBy !== req.user?.id) {
      throw ValidationError('只能释放自己领取的选题');
    }

    const updatedTopic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        status: TopicStatus.SCREEN_PASSED,
        lockedBy: null,
        lockedAt: null
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.UNLOCKED,
        details: `释放选题`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: updatedTopic
    });
  } catch (error) {
    next(error);
  }
};

export const addReview = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;
    const { comment, isApproved } = req.body;

    if (!comment) {
      throw ValidationError('审核意见为必填项');
    }

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = topic.status as TopicStatus;
    if (topicStatus !== TopicStatus.REVIEWING) {
      throw InvalidStatusTransitionError('只能对正在审核中的选题提交审核意见');
    }

    if (topic.lockedBy !== req.user?.id) {
      throw ValidationError('只能审核自己领取的选题');
    }

    const review = await prisma.review.create({
      data: {
        topicId,
        reviewerId: req.user!.id,
        comment,
        isApproved
      },
      include: {
        reviewer: { select: { id: true, username: true } }
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId,
        userId: req.user?.id,
        action: isApproved ? AuditAction.APPROVED : AuditAction.REJECTED,
        details: `提交审核意见: ${isApproved ? '通过' : '驳回'}`,
        ipAddress: req.ip
      }
    });

    res.status(201).json({
      success: true,
      data: review
    });
  } catch (error) {
    next(error);
  }
};

export const finalApprove = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = topic.status as TopicStatus;
    if (topicStatus !== TopicStatus.REVIEWING) {
      throw InvalidStatusTransitionError('只能对正在审核中的选题进行最终审批');
    }

    const updatedTopic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        status: TopicStatus.APPROVED,
        reviewedAt: new Date(),
        lockedBy: null,
        lockedAt: null
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.APPROVED,
        details: `最终审批通过`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: updatedTopic
    });
  } catch (error) {
    next(error);
  }
};

export const finalReject = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;
    const { allowResubmit = true } = req.body;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = topic.status as TopicStatus;
    if (topicStatus !== TopicStatus.REVIEWING) {
      throw InvalidStatusTransitionError('只能对正在审核中的选题进行最终审批');
    }

    const finalStatus = allowResubmit ? TopicStatus.RESUBMITTED : TopicStatus.REJECTED;

    const updatedTopic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        status: finalStatus,
        reviewedAt: new Date(),
        lockedBy: null,
        lockedAt: null
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.REJECTED,
        details: `最终审批驳回${allowResubmit ? '，允许重新提交' : ''}`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: updatedTopic
    });
  } catch (error) {
    next(error);
  }
};

export const getReviewHistory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const reviews = await prisma.review.findMany({
      where: { topicId },
      include: {
        reviewer: { select: { id: true, username: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: reviews
    });
  } catch (error) {
    next(error);
  }
};