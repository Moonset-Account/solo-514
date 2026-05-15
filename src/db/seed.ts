import { v4 as uuidv4 } from "uuid";
import { db } from "./index";
import { users, screeningRules, applications } from "./schema";

const seed = async () => {
  console.log("🌱  开始初始化数据库...");

  const now = Date.now();

  const adminId = uuidv4();
  const reviewer1Id = uuidv4();
  const reviewer2Id = uuidv4();
  const applicant1Id = uuidv4();
  const applicant2Id = uuidv4();

  await db.insert(users).values([
    { id: adminId, username: "admin", password: "admin123", role: "admin", name: "系统管理员", department: "信息中心", createdAt: now },
    { id: reviewer1Id, username: "reviewer1", password: "reviewer123", role: "reviewer", name: "审核员张三", department: "审核一科", createdAt: now },
    { id: reviewer2Id, username: "reviewer2", password: "reviewer123", role: "reviewer", name: "审核员李四", department: "审核二科", createdAt: now },
    { id: applicant1Id, username: "applicant1", password: "applicant123", role: "applicant", name: "申请人王五", department: "企业A", createdAt: now },
    { id: applicant2Id, username: "applicant2", password: "applicant123", role: "applicant", name: "测试用户", department: "测试企业", createdAt: now },
  ]);

  console.log("✅  用户数据已插入");

  const timestamp = Date.now();

  await db.insert(screeningRules).values([
    { id: uuidv4(), ruleCode: "RULE_001", ruleName: "大额补贴预警", ruleType: "amount", condition: "amount > 100000", riskLevel: "high", priorityScore: 50, isEnabled: 1, createdAt: now },
    { id: uuidv4(), ruleCode: "RULE_002", ruleName: "中等额度预警", ruleType: "custom", condition: "amount > 50000", riskLevel: "medium", priorityScore: 30, isEnabled: 1, createdAt: now },
    { id: uuidv4(), ruleCode: "RULE_003", ruleName: "黑名单用户检测", ruleType: "blacklist", condition: "name contains '测试'", riskLevel: "high", priorityScore: 100, isEnabled: 1, createdAt: now },
    { id: uuidv4(), ruleCode: "RULE_004", ruleName: "重复申请检测", ruleType: "duplicate", condition: "same applicant in 30 days", riskLevel: "medium", priorityScore: 40, isEnabled: 0, createdAt: now },
  ]);

  console.log("✅  规则数据已插入");

  await db.insert(applications).values([
    { id: uuidv4(), applicationNo: `SUB${timestamp}001`, applicantId: applicant1Id, applicantName: "王五", subsidyType: "科技创新补贴", amount: 80000, status: "draft", sourceChannel: "线上申报", priority: 0, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: uuidv4(), applicationNo: `SUB${timestamp}002`, applicantId: applicant1Id, applicantName: "王五", subsidyType: "稳岗返还补贴", amount: 15000, status: "submitted", sourceChannel: "线下窗口", priority: 0, riskLevel: "low", submittedAt: now, createdAt: now, updatedAt: now },
    { id: uuidv4(), applicationNo: `SUB${timestamp}003`, applicantId: applicant1Id, applicantName: "王五", subsidyType: "社保补贴", amount: 120000, status: "screened", sourceChannel: "线上申报", priority: 80, riskLevel: "high", createdAt: now, updatedAt: now },
  ]);

  console.log("✅  申请数据已插入");

  console.log("🎉  数据库初始化完成!");
  console.log("");
  console.log("📝  测试账号:");
  console.log("   管理员: admin / admin123");
  console.log("   审核员: reviewer1 / reviewer123");
  console.log("   申请人: applicant1 / applicant123");
};

seed();
