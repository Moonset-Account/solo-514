import { Response, NextFunction } from 'express';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth';

export const getAuditLogs = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const {
      page = 1,
      limit = 20,
      topicId,
      userId,
      action,
      startDate,
      endDate
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {};
    if (topicId) where.topicId = topicId;
    if (userId) where.userId = userId;
    if (action) where.action = action;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) where.createdAt.lte = new Date(endDate as string);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          topic: { select: { id: true, title: true } },
          user: { select: { id: true, username: true } }
        }
      }),
      prisma.auditLog.count({ where })
    ]);

    res.json({
      success: true,
      data: {
        logs,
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

export const getTopicAuditLogs = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const logs = await prisma.auditLog.findMany({
      where: { topicId },
      orderBy: { createdAt: 'asc' },
      include: {
        user: { select: { id: true, username: true } }
      }
    });

    res.json({
      success: true,
      data: logs
    });
  } catch (error) {
    next(error);
  }
};