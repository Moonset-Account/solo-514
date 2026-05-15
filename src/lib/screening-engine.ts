import { ScreeningRule, Candidate } from '@prisma/client';
import { prisma } from './prisma';
import { RiskLevel, RiskLevelType } from '../types/common';

interface ScreeningContext {
  candidate: Candidate;
  applicationId: string;
}

interface RuleExecutionResult {
  ruleId: string;
  ruleName: string;
  ruleCode: string;
  hit: boolean;
  riskLevel: string;
  riskScore: number;
  tags: string[];
  details?: string;
}

interface ScreeningSummary {
  totalScore: number;
  overallRiskLevel: string;
  hitRules: RuleExecutionResult[];
  allTags: string[];
  priority: number;
}

export class ScreeningEngine {
  private rules: ScreeningRule[] = [];

  async loadRules() {
    this.rules = await prisma.screeningRule.findMany({
      where: { enabled: true },
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
    return this;
  }

  private evaluateRule(rule: ScreeningRule, context: ScreeningContext): boolean {
    try {
      const candidate = context.candidate;
      const expression = rule.expression;

      if (expression.includes('age')) {
        const birthDate = candidate.birthDate;
        let age = 30;
        if (birthDate) {
          const today = new Date();
          age = today.getFullYear() - birthDate.getFullYear();
          const monthDiff = today.getMonth() - birthDate.getMonth();
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
        }
        return eval(expression.replace(/age/g, age.toString()));
      }

      if (expression.includes('education')) {
        const edu = candidate.education || '';
        return eval(expression.replace(/education/g, `"${edu}"`));
      }

      if (expression.includes('idCard')) {
        const idCard = candidate.idCard || '';
        if (expression.includes('.match')) {
          const regexMatch = expression.match(/\/(.+)\//);
          if (regexMatch) {
            const regex = new RegExp(regexMatch[1]);
            const result = regex.test(idCard);
            return expression.startsWith('!') ? !result : result;
          }
        }
        return false;
      }

      if (expression.includes('name')) {
        const name = candidate.name || '';
        const blacklistMatch = expression.match(/\[(.+)\]/);
        if (blacklistMatch) {
          const names = blacklistMatch[1].split(',').map(n => n.trim().replace(/['"]/g, ''));
          return names.includes(name);
        }
      }

      if (expression.includes('experience')) {
        const experience = 5;
        return eval(expression.replace(/experience/g, experience.toString()));
      }

      return false;
    } catch (error) {
      console.error(`Rule evaluation failed for ${rule.code}:`, error);
      return false;
    }
  }

  async execute(context: ScreeningContext): Promise<ScreeningSummary> {
    const results: RuleExecutionResult[] = [];
    let totalScore = 0;
    const allTags: string[] = [];

    for (const rule of this.rules) {
      const hit = this.evaluateRule(rule, context);
      const tags = JSON.parse(rule.tags || '[]');

      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        ruleCode: rule.code,
        hit,
        riskLevel: rule.riskLevel,
        riskScore: hit ? rule.riskScore : 0,
        tags,
        details: hit ? `规则命中: ${rule.description}` : `规则未触发: ${rule.description}`,
      });

      if (hit) {
        totalScore += rule.riskScore;
        allTags.push(...tags);
      }
    }

    const overallRiskLevel = this.calculateRiskLevel(totalScore);
    const priority = this.calculatePriority(totalScore, results);

    return {
      totalScore,
      overallRiskLevel,
      hitRules: results.filter(r => r.hit),
      allTags: [...new Set(allTags)],
      priority,
    };
  }

  private calculateRiskLevel(score: number): RiskLevelType {
    if (score >= 80) return RiskLevel.CRITICAL;
    if (score >= 50) return RiskLevel.HIGH;
    if (score >= 20) return RiskLevel.MEDIUM;
    return RiskLevel.LOW;
  }

  private calculatePriority(totalScore: number, results: RuleExecutionResult[]): number {
    let priority = totalScore;

    const hasCritical = results.some(r => r.hit && r.riskLevel === RiskLevel.CRITICAL);
    const hasHigh = results.some(r => r.hit && r.riskLevel === RiskLevel.HIGH);

    if (hasCritical) priority += 50;
    else if (hasHigh) priority += 25;

    return Math.min(100, priority);
  }

  async saveResults(applicationId: string, summary: ScreeningSummary) {
    await prisma.$transaction(async (tx) => {
      for (const result of summary.hitRules) {
        await tx.screenResult.create({
          data: {
            applicationId,
            ruleId: result.ruleId,
            hit: true,
            riskLevel: result.riskLevel,
            riskScore: result.riskScore,
            details: result.details,
          },
        });
      }

      await tx.application.update({
        where: { id: applicationId },
        data: {
          riskScore: summary.totalScore,
          riskLevel: summary.overallRiskLevel,
          riskTags: JSON.stringify(summary.allTags),
          priority: summary.priority,
          status: 'PENDING_REVIEW',
        },
      });
    });
  }
}

export const screeningEngine = new ScreeningEngine();
