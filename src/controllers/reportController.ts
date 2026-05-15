import { Response, NextFunction } from 'express';
import { TopicStatus, RiskLevel, AuditAction } from '../types/enums';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import ExcelJS from 'exceljs';

export const getStatistics = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const [
      totalTopics,
      topicsByStatus,
      topicsByPriority,
      topicsByRiskLevel,
      topicsByChannel,
      recentActivity
    ] = await Promise.all([
      prisma.topic.count(),
      prisma.topic.groupBy({
        by: ['status'],
        _count: true
      }),
      prisma.topic.groupBy({
        by: ['priority'],
        _count: true
      }),
      prisma.topic.groupBy({
        by: ['riskLevel'],
        _count: true
      }),
      prisma.topic.groupBy({
        by: ['channelId'],
        _count: true,
        orderBy: { _count: { status: 'desc' } }
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          topic: { select: { title: true } },
          user: { select: { username: true } }
        }
      })
    ]);

    const channels = await prisma.channel.findMany({
      where: { id: { in: topicsByChannel.map(c => c.channelId).filter(Boolean) as string[] } }
    });

    const channelMap = new Map(channels.map(c => [c.id, c.name]));

    res.json({
      success: true,
      data: {
        total: totalTopics,
        byStatus: topicsByStatus.map(item => ({
          status: item.status,
          count: item._count
        })),
        byPriority: topicsByPriority.map(item => ({
          priority: item.priority,
          count: item._count
        })),
        byRiskLevel: topicsByRiskLevel.map(item => ({
          riskLevel: item.riskLevel,
          count: item._count
        })),
        byChannel: topicsByChannel.map(item => ({
          channelId: item.channelId,
          channelName: item.channelId ? channelMap.get(item.channelId) : null,
          count: item._count
        })),
        recentActivity
      }
    });
  } catch (error) {
    next(error);
  }
};

export const exportTopics = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { status, format = 'xlsx' } = req.query;

    const where: any = {};
    if (status) where.status = status;

    const topics = await prisma.topic.findMany({
      where,
      include: {
        channel: true,
        riskTags: true,
        submittedBy: { select: { username: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('选题列表');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 36 },
        { header: '标题', key: 'title', width: 40 },
        { header: '作者', key: 'author', width: 20 },
        { header: '字数', key: 'wordCount', width: 10 },
        { header: '分类', key: 'category', width: 15 },
        { header: '状态', key: 'status', width: 15 },
        { header: '优先级', key: 'priority', width: 10 },
        { header: '风险等级', key: 'riskLevel', width: 12 },
        { header: '风险标签', key: 'riskTags', width: 30 },
        { header: '初筛得分', key: 'screenScore', width: 10 },
        { header: '来源渠道', key: 'channel', width: 20 },
        { header: '提交人', key: 'submittedBy', width: 15 },
        { header: '提交时间', key: 'submittedAt', width: 20 },
        { header: '创建时间', key: 'createdAt', width: 20 }
      ];

      topics.forEach(topic => {
        const tags = topic.riskTags.map((rt: any) => rt.tag).join(', ');
        worksheet.addRow({
          id: topic.id,
          title: topic.title,
          author: topic.author,
          wordCount: topic.wordCount,
          category: topic.category,
          status: topic.status,
          priority: topic.priority,
          riskLevel: topic.riskLevel,
          riskTags: tags,
          screenScore: topic.screenScore,
          channel: topic.channel?.name,
          submittedBy: topic.submittedBy?.username,
          submittedAt: topic.submittedAt?.toISOString().split('T')[0],
          createdAt: topic.createdAt.toISOString().split('T')[0]
        });
      });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=topics_${Date.now()}.xlsx`);

      await workbook.xlsx.write(res);
      res.end();
    } else {
      res.json({
        success: true,
        data: topics
      });
    }
  } catch (error) {
    next(error);
  }
};

export const getChannelStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const channels = await prisma.channel.findMany({
      include: {
        _count: {
          select: { topics: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: channels
    });
  } catch (error) {
    next(error);
  }
};

export const createChannel = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, description, isActive = true } = req.body;

    const channel = await prisma.channel.create({
      data: { name, description, isActive }
    });

    res.status(201).json({
      success: true,
      data: channel
    });
  } catch (error) {
    next(error);
  }
};