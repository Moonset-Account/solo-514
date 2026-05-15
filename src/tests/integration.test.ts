import { describe, it, expect, beforeEach } from "vitest";
import supertest from "supertest";
import { createTestApp } from "./setup";
import { db } from "../db";
import { attachments, applications, auditLogs, riskTags, users, screeningRules, reviewRecords } from "../db/schema";
import { v4 as uuidv4 } from "uuid";
import { generateToken } from "../middleware/auth";

const app = createTestApp();
const testUser = {
  id: uuidv4(),
  username: "testuser",
  role: "admin" as const,
  name: "测试用户",
};
const authToken = generateToken(testUser);

const request = () => supertest(app.callback());

describe("政务补贴 API 集成测试", () => {
  beforeEach(async () => {
    await db.delete(attachments);
    await db.delete(reviewRecords);
    await db.delete(riskTags);
    await db.delete(applications);
    await db.delete(auditLogs);
    await db.delete(screeningRules);
    await db.delete(users);

    await db.insert(users).values([
      { id: testUser.id, username: testUser.username, password: "testpass", role: testUser.role, name: testUser.name, department: "测试部门", createdAt: Date.now() },
      { id: uuidv4(), username: "admin", password: "admin123", role: "admin", name: "系统管理员", department: "信息中心", createdAt: Date.now() },
    ]);

    await db.insert(screeningRules).values([
      { id: uuidv4(), ruleCode: "RULE_001", ruleName: "大额补贴预警", ruleType: "amount", condition: "amount > 100000", riskLevel: "high", priorityScore: 50, isEnabled: 1, createdAt: Date.now() },
      { id: uuidv4(), ruleCode: "RULE_002", ruleName: "黑名单用户检测", ruleType: "blacklist", condition: "name contains '测试'", riskLevel: "high", priorityScore: 100, isEnabled: 1, createdAt: Date.now() },
    ]);
  });

  describe("1. 申请管理接口", () => {
    it("应该成功创建申请", async () => {
      const response = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          applicantName: "测试申请人",
          subsidyType: "科技创新补贴",
          amount: 50000,
          sourceChannel: "线上申报",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.applicationNo).toBeDefined();
    });

    it("应该支持分页查询申请列表", async () => {
      const now = Date.now();
      for (let i = 0; i < 15; i++) {
        await db.insert(applications).values({
          id: uuidv4(),
          applicationNo: `TEST${now}${i}`,
          applicantName: `申请人${i}`,
          subsidyType: "科技创新补贴",
          amount: 10000 + i * 1000,
          status: i % 3 === 0 ? "approved" : i % 3 === 1 ? "submitted" : "draft",
          sourceChannel: "线上申报",
          priority: 0,
          riskLevel: "low",
          createdAt: now,
          updatedAt: now,
        });
      }

      const response = await request()
        .get("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .query({ page: 1, pageSize: 10 });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.length).toBeLessThanOrEqual(10);
      expect(response.body.data.pagination.page).toBe(1);
      expect(response.body.data.pagination.pageSize).toBe(10);
      expect(response.body.data.pagination.total).toBe(15);
      expect(response.body.data.pagination.totalPages).toBe(2);
    });

    it("应该支持按状态过滤查询", async () => {
      const now = Date.now();
      for (let i = 0; i < 5; i++) {
        await db.insert(applications).values({
          id: uuidv4(),
          applicationNo: `TEST${now}${i}`,
          applicantName: `申请人${i}`,
          subsidyType: "科技创新补贴",
          amount: 10000,
          status: i % 2 === 0 ? "approved" : "submitted",
          sourceChannel: "线上申报",
          priority: 0,
          riskLevel: "low",
          createdAt: now,
          updatedAt: now,
        });
      }

      const response = await request()
        .get("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .query({ status: "approved" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.every((item: any) => item.status === "approved")).toBe(true);
    });

    it("应该能查询申请详情", async () => {
      const createResponse = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          applicantName: "详情测试申请人",
          subsidyType: "稳岗返还补贴",
          amount: 30000,
          sourceChannel: "线下窗口",
        });

      const appId = createResponse.body.data.id;

      const response = await request()
        .get(`/api/applications/${appId}`)
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(appId);
      expect(response.body.data.applicantName).toBe("详情测试申请人");
    });

    it("应该能提交申请", async () => {
      const createResponse = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          applicantName: "提交测试申请人",
          subsidyType: "科技创新补贴",
          amount: 40000,
          sourceChannel: "线上申报",
        });

      const appId = createResponse.body.data.id;

      const response = await request()
        .post(`/api/applications/${appId}/submit`)
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("submitted");
    });

    it("应该能添加附件", async () => {
      const createResponse = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          applicantName: "附件测试申请人",
          subsidyType: "科技创新补贴",
          amount: 60000,
          sourceChannel: "线上申报",
        });

      const appId = createResponse.body.data.id;

      const response = await request()
        .post(`/api/applications/${appId}/attachments`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          fileName: "申请材料.pdf",
          fileType: "application/pdf",
          fileSize: 102400,
          category: "证明材料",
          fileUrl: "/uploads/test.pdf",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBeDefined();
    });

    it("应该支持批量更新状态", async () => {
      const ids: string[] = [];
      const now = Date.now();
      for (let i = 0; i < 3; i++) {
        const id = uuidv4();
        ids.push(id);
        await db.insert(applications).values({
          id,
          applicationNo: `BATCH${now}${i}`,
          applicantName: `批量申请人${i}`,
          subsidyType: "科技创新补贴",
          amount: 20000,
          status: "draft",
          sourceChannel: "线上申报",
          priority: 0,
          riskLevel: "low",
          createdAt: now,
          updatedAt: now,
        });
      }

      const response = await request()
        .post("/api/applications/batch-update")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          ids,
          status: "submitted",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.updatedCount).toBe(3);
    });
  });

  describe("2. 初筛管理接口", () => {
    it("应该能执行初筛并标记风险", async () => {
      const createResponse = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          applicantName: "测试用户",
          subsidyType: "大额补贴",
          amount: 150000,
          sourceChannel: "线上申报",
        });

      const appId = createResponse.body.data.id;

      const response = await request()
        .post(`/api/screening/${appId}/execute`)
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.riskLevel).toBeDefined();
    });

    it("应该能获取初筛规则列表", async () => {
      const response = await request()
        .get("/api/screening/rules")
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe("3. 审核管理接口", () => {
    it("应该能完成完整的审核流程：领取 -> 通过", async () => {
      const appId = uuidv4();
      const now = Date.now();
      await db.insert(applications).values({
        id: appId,
        applicationNo: "REVIEWTEST001",
        applicantName: "审核测试申请人",
        subsidyType: "科技创新补贴",
        amount: 80000,
        status: "screened",
        sourceChannel: "线上申报",
        priority: 50,
        riskLevel: "medium",
        createdAt: now,
        updatedAt: now,
      });

      const claimResponse = await request()
        .post(`/api/review/${appId}/claim`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(claimResponse.status).toBe(200);
      expect(claimResponse.body.success).toBe(true);

      const approveResponse = await request()
        .post(`/api/review/${appId}/approve`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          opinion: "材料齐全，符合要求，予以通过",
        });
      expect(approveResponse.status).toBe(200);
      expect(approveResponse.body.success).toBe(true);

      const detailResponse = await request()
        .get(`/api/applications/${appId}`)
        .set("Authorization", `Bearer ${authToken}`);
      expect(detailResponse.body.data.status).toBe("approved");
    });

    it("应该能驳回申请", async () => {
      const appId = uuidv4();
      const now = Date.now();
      await db.insert(applications).values({
        id: appId,
        applicationNo: "REJECTTEST001",
        applicantName: "驳回测试申请人",
        subsidyType: "科技创新补贴",
        amount: 60000,
        status: "screened",
        sourceChannel: "线上申报",
        priority: 30,
        riskLevel: "low",
        createdAt: now,
        updatedAt: now,
      });

      await request()
        .post(`/api/review/${appId}/claim`)
        .set("Authorization", `Bearer ${authToken}`);

      const rejectResponse = await request()
        .post(`/api/review/${appId}/reject`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          opinion: "材料不完整，需要补充",
        });

      expect(rejectResponse.status).toBe(200);
      expect(rejectResponse.body.success).toBe(true);
    });

    it("应该能退回申请重新提交", async () => {
      const appId = uuidv4();
      const now = Date.now();
      await db.insert(applications).values({
        id: appId,
        applicationNo: "RETURNTEST001",
        applicantName: "退回测试申请人",
        subsidyType: "科技创新补贴",
        amount: 40000,
        status: "screened",
        sourceChannel: "线上申报",
        priority: 20,
        riskLevel: "low",
        createdAt: now,
        updatedAt: now,
      });

      await request()
        .post(`/api/review/${appId}/claim`)
        .set("Authorization", `Bearer ${authToken}`);

      const returnResponse = await request()
        .post(`/api/review/${appId}/return`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
          opinion: "需要修改申请信息后重新提交",
        });

      expect(returnResponse.status).toBe(200);
      expect(returnResponse.body.success).toBe(true);
    });

    it("应该能查询审核记录（审核意见链）", async () => {
      const appId = uuidv4();
      const now = Date.now();
      await db.insert(applications).values({
        id: appId,
        applicationNo: "RECORDS001",
        applicantName: "记录测试申请人",
        subsidyType: "科技创新补贴",
        amount: 50000,
        status: "approved",
        sourceChannel: "线上申报",
        priority: 0,
        riskLevel: "low",
        createdAt: now,
        updatedAt: now,
      });

      await db.insert(reviewRecords).values([
        { id: uuidv4(), applicationId: appId, reviewerId: testUser.id, reviewerName: testUser.name, action: "claim", opinion: "审核员领取申请", fromStatus: "screened", toStatus: "reviewing", createdAt: now },
        { id: uuidv4(), applicationId: appId, reviewerId: testUser.id, reviewerName: testUser.name, action: "approve", opinion: "材料齐全，通过审核", fromStatus: "reviewing", toStatus: "approved", createdAt: now + 1000 },
      ]);

      const response = await request()
        .get(`/api/applications/${appId}`)
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.reviewRecords).toBeDefined();
      expect(response.body.data.reviewRecords.length).toBe(2);
    });
  });

  describe("4. 统计报表接口", () => {
    it("应该能获取统计数据", async () => {
      const now = Date.now();
      for (let i = 0; i < 3; i++) {
        await db.insert(applications).values({
          id: uuidv4(),
          applicationNo: `STAT${now}${i}`,
          applicantName: `统计申请人${i}`,
          subsidyType: "科技创新补贴",
          amount: 30000,
          status: i === 0 ? "approved" : i === 1 ? "rejected" : "reviewing",
          sourceChannel: "线上申报",
          priority: 0,
          riskLevel: "low",
          createdAt: now,
          updatedAt: now,
        });
      }

      const response = await request()
        .get("/api/statistics")
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.totalApplications).toBeGreaterThanOrEqual(3);
      expect(response.body.data.approvedCount).toBe(1);
      expect(response.body.data.rejectedCount).toBe(1);
      expect(response.body.data.reviewingCount).toBe(1);
      expect(response.body.data.approvalRate).toBeDefined();
    });

    it("应该能导出申请数据", async () => {
      const response = await request()
        .get("/api/export/applications")
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toContain("csv");
      expect(typeof response.text).toBe("string");
      expect(response.text).toContain("申请编号");
    });

    it("应该能按状态过滤导出数据", async () => {
      const now = Date.now();
      for (let i = 0; i < 2; i++) {
        await db.insert(applications).values({
          id: uuidv4(),
          applicationNo: `EXPORT${now}${i}`,
          applicantName: `导出申请人${i}`,
          subsidyType: "科技创新补贴",
          amount: 30000,
          status: "approved",
          sourceChannel: "线上申报",
          priority: 0,
          riskLevel: "low",
          createdAt: now,
          updatedAt: now,
        });
      }

      const response = await request()
        .get("/api/export/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .query({ status: "approved" });

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toContain("csv");
      expect(typeof response.text).toBe("string");
    });
  });

  describe("5. 审计日志接口", () => {
    it("应该能查询审计日志", async () => {
      const now = Date.now();
      for (let i = 0; i < 5; i++) {
        await db.insert(auditLogs).values({
          id: uuidv4(),
          userId: "user123",
          userName: "测试用户",
          action: i % 2 === 0 ? "create" : "update",
          resourceType: "application",
          resourceId: uuidv4(),
          createdAt: now,
        });
      }

      const response = await request()
        .get("/api/audit-logs")
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.length).toBeGreaterThanOrEqual(5);
    });

    it("应该能按操作类型过滤审计日志", async () => {
      const now = Date.now();
      for (let i = 0; i < 5; i++) {
        await db.insert(auditLogs).values({
          id: uuidv4(),
          userId: "user123",
          userName: "测试用户",
          action: i % 2 === 0 ? "create" : "update",
          resourceType: "application",
          resourceId: uuidv4(),
          createdAt: now,
        });
      }

      const response = await request()
        .get("/api/audit-logs")
        .set("Authorization", `Bearer ${authToken}`)
        .query({ action: "create" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.data.every((log: any) => log.action === "create")).toBe(true);
    });
  });

  describe("6. 认证接口", () => {
    it("应该能登录并返回 token", async () => {
      const response = await request()
        .post("/api/auth/login")
        .send({
          username: "admin",
          password: "admin123",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeDefined();
      expect(response.body.data.user).toBeDefined();
    });

    it("登录失败应该返回 401 错误", async () => {
      const response = await request()
        .post("/api/auth/login")
        .send({
          username: "admin",
          password: "wrongpassword",
        });

      expect(response.status).toBe(401);
    });

    it("未登录访问接口应该返回 401", async () => {
      const response = await request()
        .get("/api/applications");

      expect(response.status).toBe(401);
    });
  });

  describe("7. 幂等性测试", () => {
    it("应该支持幂等键提交，重复请求返回相同结果", async () => {
      const idempotencyKey = uuidv4();
      
      const response1 = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .set("x-idempotency-key", idempotencyKey)
        .send({
          applicantName: "幂等测试申请人",
          subsidyType: "科技创新补贴",
          amount: 50000,
          sourceChannel: "线上申报",
        });

      const response2 = await request()
        .post("/api/applications")
        .set("Authorization", `Bearer ${authToken}`)
        .set("x-idempotency-key", idempotencyKey)
        .send({
          applicantName: "幂等测试申请人",
          subsidyType: "科技创新补贴",
          amount: 50000,
          sourceChannel: "线上申报",
        });

      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);
      expect(response1.body.data.id).toBe(response2.body.data.id);
    });
  });
});
