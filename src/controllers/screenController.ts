import { Response, NextFunction } from 'express';
import { TopicStatus, RiskLevel, Priority, AuditAction } from '../types/enums';
import prisma from '../config/prisma';
import { AuthRequest } from '../middleware/auth';
import { NotFoundError, ValidationError, InvalidStatusTransitionError } from '../utils/errors';

export const runScreening = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { topicId } = req.params;

    const topic = await prisma.topic.findUnique({ where: { id: topicId } });
    if (!topic) {
      throw NotFoundError('选题不存在');
    }

    if (topic.status !== TopicStatus.SUBMITTED) {
      throw InvalidStatusTransitionError('只能对已提交的选题进行规则初筛');
    }

    const activeRules = await prisma.rule.findMany({
      where: { isActive: true }
    });

    const riskTags: string[] = [];
    let maxRiskLevel: RiskLevel = RiskLevel.NONE;
    let totalPriorityBoost = 0;
    let score = 100;

    for (const rule of activeRules) {
      let matched = false;

      switch (rule.conditionType) {
        case 'WORD_COUNT_MIN':
          matched = topic.wordCount !== null && topic.wordCount !== undefined && topic.wordCount >= parseInt(rule.conditionValue);
          break;
        case 'WORD_COUNT_MAX':
          matched = topic.wordCount !== null && topic.wordCount !== undefined && topic.wordCount <= parseInt(rule.conditionValue);
          break;
        case 'TITLE_CONTAINS':
          matched = topic.title.includes(rule.conditionValue);
          break;
        case 'DESCRIPTION_CONTAINS':
          matched = topic.description.includes(rule.conditionValue);
          break;
        case 'CATEGORY_IS':
          matched = topic.category === rule.conditionValue;
          break;
        case 'AUTHOR_IS':
          matched = topic.author === rule.conditionValue;
          break;
        default:
          continue;
      }

      if (matched) {
        riskTags.push(rule.riskTag);
        const ruleRiskLevel = rule.riskLevel as RiskLevel;
        if (ruleRiskLevel > maxRiskLevel) {
          maxRiskLevel = ruleRiskLevel;
        }
        totalPriorityBoost += rule.priorityBoost;

        switch (ruleRiskLevel) {
          case RiskLevel.LOW:
            score -= 10;
            break;
          case RiskLevel.MEDIUM:
            score -= 25;
            break;
          case RiskLevel.HIGH:
            score -= 50;
            break;
          case RiskLevel.CRITICAL:
            score -= 80;
            break;
        }
      }
    }

    let newPriority = topic.priority;
    const topicPriority = topic.priority as Priority;
    if (totalPriorityBoost >= 3 && topicPriority !== Priority.URGENT) {
      newPriority = Priority.URGENT;
    } else if (totalPriorityBoost >= 2 && topicPriority === Priority.LOW) {
      newPriority = Priority.MEDIUM;
    } else if (totalPriorityBoost >= 1 && topicPriority === Priority.MEDIUM) {
      newPriority = Priority.HIGH;
    }

    const screenPassed = score >= 60;
    const finalStatus = screenPassed ? TopicStatus.SCREEN_PASSED : TopicStatus.SCREEN_REJECTED;

    await prisma.riskTag.deleteMany({ where: { topicId } });
    const riskTagData = riskTags.map(tag => ({ topicId, tag }));
    if (riskTagData.length > 0) {
      await prisma.riskTag.createMany({ data: riskTagData });
    }

    const updatedTopic = await prisma.topic.update({
      where: { id: topicId },
      data: {
        status: finalStatus,
        riskLevel: maxRiskLevel,
        screenScore: Math.max(0, score),
        priority: newPriority,
        screenedAt: new Date()
      },
      include: { riskTags: true }
    });

    await prisma.auditLog.create({
      data: {
        topicId: updatedTopic.id,
        userId: req.user?.id,
        action: AuditAction.SCREENED,
        details: `规则初筛完成，得分: ${Math.max(0, score)}，风险标签: ${riskTags.join(', ')}`,
        ipAddress: req.ip
      }
    });

    res.json({
      success: true,
      data: {
        topic: updatedTopic,
        screenResult: {
          score: Math.max(0, score),
          riskTags,
          riskLevel: maxRiskLevel,
          passed: screenPassed,
          matchedRules: activeRules.filter(r => riskTags.includes(r.riskTag)).map(r => r.name)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createRule = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, description, conditionType, conditionValue, riskTag, riskLevel, priorityBoost } = req.body;

    if (!name || !conditionType || !conditionValue || !riskTag || !riskLevel) {
      throw ValidationError('缺少必填字段');
    }

    const rule = await prisma.rule.create({
      data: {
        name,
        description,
        conditionType,
        conditionValue,
        riskTag,
        riskLevel,
        priorityBoost: priorityBoost || 0
      }
    });

    res.status(201).json({
      success: true,
      data: rule
    });
  } catch (error) {
    next(error);
  }
};

export const getRules = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const rules = await prisma.rule.findMany({
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: rules
    });
  } catch (error) {
    next(error);
  }
};

export const updateRule = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, description, conditionType, conditionValue, riskTag, riskLevel, priorityBoost, isActive } = req.body;

    const rule = await prisma.rule.update({
      where: { id },
      data: {
        name,
        description,
        conditionType,
        conditionValue,
        riskTag,
        riskLevel,
        priorityBoost,
        isActive
      }
    });

    res.json({
      success: true,
      data: rule
    });
  } catch (error) {
    next(error);
  }
};

export const deleteRule = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    await prisma.rule.delete({ where: { id } });

    res.json({
      success: true,
      message: '规则已删除'
    });
  } catch (error) {
    next(error);
  }
};