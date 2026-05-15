import { Response, NextFunction } from 'express';
import { TopicStatus, UserRole, AuditAction, Priority } from '../types/enums';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { NotFoundError, ValidationError, DuplicateSubmissionError, InvalidStatusTransitionError } from '../utils/errors';
import { v4 as uuidv4 } from 'uuid';

export const createTopic = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { title, description, author, wordCount, category, channelId, idempotencyKey } = req.body;

    if (!title || !description || !author) {
      throw ValidationError('标题、描述和作者为必填项');
    }

    if (idempotencyKey) {
      const existing = await prisma.topic.findUnique({
        where: { idempotencyKey }
      });
      if (existing) {
        throw DuplicateSubmissionError('重复提交');
      }
    }

    const topic = await prisma.topic.create({
      data: {
        title,
        description,
        author,
        wordCount,
        category,
        channelId,
        idempotencyKey: idempotencyKey || uuidv4(),
        submittedById: req.user?.id
      },
      include: {
        channel: true,
        attachments: true,
        riskTags: true
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: topic.id,
        userId: req.user?.id,
        action: AuditAction.CREATED,
        details: `创建选题: ${title}`,
        ipAddress: req.ip
      }
    });

    res.status(201).json({
      success: true,
      data: topic
    });
  } catch (error) {
    next(error);
  }
};

export const getTopics = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      priority,
      riskLevel,
      channelId,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (riskLevel) where.riskLevel = riskLevel;
    if (channelId) where.channelId = channelId;
    if (search) {
      where.OR = [
        { title: { contains: search as string } },
        { description: { contains: search as string } },
        { author: { contains: search as string } }
      ];
    }

    const [topics, total] = await Promise.all([
      prisma.topic.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { [sortBy as string]: sortOrder },
        include: {
          channel: true,
          attachments: true,
          riskTags: true,
          submittedBy: { select: { id: true, username: true } }
        }
      }),
      prisma.topic.count({ where })
    ]);

    res.json({
      success: true,
      data: {
        topics,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getTopicById = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const topic = await prisma.topic.findUnique({
      where: { id },
      include: {
        channel: true,
        attachments: true,
        riskTags: true,
        reviews: {
          include: {
            reviewer: { select: { id: true, username: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        submittedBy: { select: { id: true, username: true } }
      }
    });

    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    res.json({
      success: true,
      data: topic
    });
  } catch (error) {
    next(error);
  }
};

export const updateTopic = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { title, description, author, wordCount, category, channelId } = req.body;

    const existingTopic = await prisma.topic.findUnique({ where: { id } });
    if (!existingTopic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = existingTopic.status as TopicStatus;
    if (topicStatus !== TopicStatus.DRAFT && topicStatus !== TopicStatus.RESUBMITTED) {
      throw InvalidStatusTransitionError('只能编辑草稿或被驳回的选题');
    }

    const topic = await prisma.topic.update({
      where: { id },
      data: {
        title,
        description,
        author,
        wordCount,
        category,
        channelId
      },
      include: {
        channel: true,
        attachments: true,
        riskTags: true
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: topic.id,
        userId: req.user?.id,
        action: AuditAction.UPDATED,
        details: `更新选题信息`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: topic
    });
  } catch (error) {
    next(error);
  }
};

export const submitTopic = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const topic = await prisma.topic.findUnique({ where: { id } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const topicStatus = topic.status as TopicStatus;
    if (topicStatus !== TopicStatus.DRAFT && topicStatus !== TopicStatus.RESUBMITTED) {
      throw InvalidStatusTransitionError('只能提交草稿或被驳回的选题');
    }

    const updatedTopic = await prisma.topic.update({
      where: { id },
      data: {
        status: TopicStatus.SUBMITTED,
        submittedAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.SUBMITTED,
        details: `提交选题审核`,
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

export const batchDeleteTopics = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      throw ValidationError('请提供要删除的选题ID列表');
    }

    await prisma.topic.deleteMany({
      where: {
        id: { in: ids }
      }
    });

    res.json({
      success: true,
      message: `成功删除 ${ids.length} 个选题`
    });
  } catch (error) {
    next(error);
  }
};

export const addAttachment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;
    const { fileName, fileType, fileSize, fileUrl } = req.body;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    const attachment = await prisma.attachment.create({
      data: {
        topicId,
        fileName,
        fileType,
        fileSize,
        fileUrl
      }
    });

    res.status(201).json({
      success: true,
      data: attachment
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAttachment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const attachment = await prisma.attachment.findUnique({ where: { id } });
    if (!attachment) {
      throw NotFoundError('附件不存在');
    }

    await prisma.attachment.delete({ where: { id } });

    res.json({
      success: true,
      message: '附件已删除'
    });
  } catch (error) {
    next(error);
  }
};