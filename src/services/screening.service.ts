import { db } from '../db/index.js';
import { screeningRules, riskTags, applications } from '../db/schema.js';
import { v4 as uuidv4 } from 'uuid';
import { eq, desc } from 'drizzle-orm';
import { ApplicationService } from './application.service.js';
import { ErrorCode } from '../types/index.js';
import type { RiskLevel } from '../types/index.js';
import { AuditService } from './audit.service.js';

export class ScreeningService {
  static async evaluateApplication(applicationId: string, userId: string, userName: string) {
    const application = await ApplicationService.getById(applicationId);
    if (!application) {
      throw new Error(ErrorCode.NOT_FOUND);
    }

    await ApplicationService.updateStatus(
      applicationId,
      'SCREENING',
      userId,
      userName,
      '开始规则初筛'
    );

    const rules = await db
      .select()
      .from(screeningRules)
      .where(eq(screeningRules.isActive, 1))
      .orderBy(desc(screeningRules.priority));

    const matchedRules: string[] = [];
    const detectedTags: Array<{
      tagName: string;
      tagCategory: string;
      severity: RiskLevel;
    }> = [];
    let maxPriority = 0;
    let maxRiskLevel: RiskLevel = 'MEDIUM';

    for (const rule of rules) {
      const condition = typeof rule.condition === 'string' 
        ? JSON.parse(rule.condition) 
        : rule.condition;
      const isMatch = this.evaluateCondition(application, condition);

      if (isMatch) {
        matchedRules.push(rule.id);
        const action = typeof rule.action === 'string'
          ? JSON.parse(rule.action)
          : rule.action;

        detectedTags.push({
          tagName: action.tag || rule.ruleName,
          tagCategory: rule.ruleType,
          severity: action.riskLevel,
        });

        if (action.priority > maxPriority) {
          maxPriority = action.priority;
        }

        const riskPriority: RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
        if (riskPriority.indexOf(action.riskLevel) > riskPriority.indexOf(maxRiskLevel)) {
          maxRiskLevel = action.riskLevel;
        }
      }
    }

    await db.delete(riskTags).where(eq(riskTags.applicationId, applicationId));

    const tagRecords = detectedTags.map((tag) => ({
      id: uuidv4(),
      applicationId,
      tagName: tag.tagName,
      tagCategory: tag.tagCategory,
      severity: tag.severity,
      ruleId: matchedRules[0] || '',
    }));

    if (tagRecords.length > 0) {
      await db.insert(riskTags).values(tagRecords);
    }

    await db
      .update(applications)
      .set({
        priority: maxPriority,
        riskLevel: maxRiskLevel,
      })
      .where(eq(applications.id, applicationId));

    await ApplicationService.updateStatus(
      applicationId,
      'PENDING_REVIEW',
      userId,
      userName,
      '规则初筛完成'
    );

    await AuditService.createLog({
      action: 'SCREENING_COMPLETED',
      resourceType: 'APPLICATION',
      resourceId: applicationId,
      userId,
      userName,
      details: {
        matchedRules: matchedRules.length,
        riskLevel: maxRiskLevel,
        priority: maxPriority,
      },
    });

    return {
      applicationId,
      matchedRules,
      riskTags: detectedTags,
      priorityScore: maxPriority,
      riskLevel: maxRiskLevel,
    };
  }

  private static evaluateCondition(application: any, condition: {
    field: string;
    operator: string;
    value: string;
  }): boolean {
    const fieldValue = application[condition.field] as string;
    if (!fieldValue) return false;

    switch (condition.operator) {
      case 'contains':
        return fieldValue.includes(condition.value);
      case 'equals':
        return fieldValue === condition.value;
      case 'startsWith':
        return fieldValue.startsWith(condition.value);
      case 'endsWith':
        return fieldValue.endsWith(condition.value);
      default:
        return false;
    }
  }

  static async getRiskTags(applicationId: string) {
    return db
      .select()
      .from(riskTags)
      .where(eq(riskTags.applicationId, applicationId))
      .orderBy(desc(riskTags.createdAt));
  }

  static async createRule(params: {
    ruleName: string;
    ruleDescription: string;
    ruleType: string;
    condition: any;
    action: any;
    priority?: number;
    userId: string;
    userName: string;
  }) {
    const ruleId = uuidv4();

    await db.insert(screeningRules).values({
      id: ruleId,
      ruleName: params.ruleName,
      ruleDescription: params.ruleDescription,
      ruleType: params.ruleType,
      condition: JSON.stringify(params.condition),
      action: JSON.stringify(params.action),
      priority: params.priority || 0,
      isActive: 1,
    });

    await AuditService.createLog({
      action: 'RULE_CREATED',
      resourceType: 'SCREENING_RULE',
      resourceId: ruleId,
      userId: params.userId,
      userName: params.userName,
      details: { ruleName: params.ruleName },
    });

    return ruleId;
  }

  static async listRules() {
    return db
      .select()
      .from(screeningRules)
      .orderBy(desc(screeningRules.priority));
  }
}
