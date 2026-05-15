import { v4 as uuidv4 } from "uuid";
import { eq, desc, and, isNull, gt, sql } from "drizzle-orm";
import { db } from "../db";
import { applications, screeningRules, riskTags } from "../db/schema";
import { AppError, ErrorCodes } from "../utils/errorCodes";

export const executeScreening = async (applicationId: string) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  const rules = await db.select().from(screeningRules).where(eq(screeningRules.isEnabled, 1));

  let riskLevel: "low" | "medium" | "high" = "low";
  let priority = 0;
  const hitTags: Array<{ ruleId: string; ruleCode: string; ruleName: string }> = [];

  for (const rule of rules) {
    let hit = false;

    if (rule.ruleType === "amount") {
      if (app.amount > 100000) {
        hit = true;
        riskLevel = "high";
        priority = Math.max(priority, 80);
      } else if (app.amount > 50000) {
        hit = true;
        riskLevel = riskLevel === "low" ? "medium" : riskLevel;
        priority = Math.max(priority, 30);
      }
    }

    if (rule.ruleType === "blacklist" && app.applicantName.includes("测试")) {
      hit = true;
      riskLevel = "high";
      priority = Math.max(priority, 100);
    }

    if (hit) {
      hitTags.push({
        ruleId: rule.id,
        ruleCode: rule.ruleCode,
        ruleName: rule.ruleName,
      });

      const tagId = uuidv4();
      await db.insert(riskTags).values({
        id: tagId,
        applicationId,
        tagCode: rule.ruleCode,
        tagName: rule.ruleName,
        description: rule.condition,
        hitRuleId: rule.id,
        createdAt: Date.now(),
      });
    }
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "screened", riskLevel, priority, updatedAt: now })
    .where(eq(applications.id, applicationId));

  return {
    applicationId,
    riskLevel,
    priority,
    hitTags,
  };
};

export const getScreeningRules = async () => {
  return await db.select().from(screeningRules).orderBy(desc(screeningRules.createdAt));
};

export const getPriorityQueue = async (limit: number = 20) => {
  const results = await db.select({
    id: applications.id,
    applicationNo: applications.applicationNo,
    applicantName: applications.applicantName,
    subsidyType: applications.subsidyType,
    amount: applications.amount,
    status: applications.status,
    priority: applications.priority,
    riskLevel: applications.riskLevel,
    sourceChannel: applications.sourceChannel,
    submittedAt: applications.submittedAt,
    createdAt: applications.createdAt,
    riskTagCount: sql<number>`COUNT(${riskTags.id})`,
  })
    .from(applications)
    .leftJoin(riskTags, eq(riskTags.applicationId, applications.id))
    .where(eq(applications.status, "screened"))
    .groupBy(applications.id)
    .orderBy(desc(applications.priority), desc(applications.createdAt))
    .limit(limit);

  return results;
};
