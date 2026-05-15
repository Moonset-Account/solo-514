import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", { enum: ["applicant", "reviewer", "admin"] }).notNull(),
  name: text("name").notNull(),
  department: text("department"),
  createdAt: integer("created_at").notNull(),
});

export const applications = sqliteTable("applications", {
  id: text("id").primaryKey(),
  applicationNo: text("application_no").notNull().unique(),
  applicantId: text("applicant_id").references(() => users.id),
  applicantName: text("applicant_name").notNull(),
  subsidyType: text("subsidy_type").notNull(),
  amount: real("amount").notNull(),
  status: text("status", {
    enum: ["draft", "submitted", "screening", "screened", "reviewing", "approved", "rejected", "returned"],
  }).notNull().default("draft"),
  sourceChannel: text("source_channel").notNull(),
  priority: integer("priority").default(0),
  riskLevel: text("risk_level", { enum: ["low", "medium", "high"] }).default("low"),
  currentReviewerId: text("current_reviewer_id").references(() => users.id),
  submittedAt: integer("submitted_at"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const attachments = sqliteTable("attachments", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").references(() => applications.id).notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  fileUrl: text("file_url").notNull(),
  category: text("category").notNull(),
  uploadedBy: text("uploaded_by").references(() => users.id),
  createdAt: integer("created_at").notNull(),
});

export const riskTags = sqliteTable("risk_tags", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").references(() => applications.id).notNull(),
  tagCode: text("tag_code").notNull(),
  tagName: text("tag_name").notNull(),
  description: text("description"),
  hitRuleId: text("hit_rule_id"),
  createdAt: integer("created_at").notNull(),
});

export const screeningRules = sqliteTable("screening_rules", {
  id: text("id").primaryKey(),
  ruleCode: text("rule_code").notNull().unique(),
  ruleName: text("rule_name").notNull(),
  ruleType: text("rule_type", { enum: ["amount", "frequency", "duplicate", "blacklist", "custom"] }).notNull(),
  condition: text("condition").notNull(),
  riskLevel: text("risk_level", { enum: ["low", "medium", "high"] }).notNull(),
  priorityScore: integer("priority_score").default(0),
  isEnabled: integer("is_enabled").notNull().default(1),
  createdAt: integer("created_at").notNull(),
});

export const reviewRecords = sqliteTable("review_records", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").references(() => applications.id).notNull(),
  reviewerId: text("reviewer_id").references(() => users.id).notNull(),
  reviewerName: text("reviewer_name").notNull(),
  action: text("action", { enum: ["claim", "release", "approve", "reject", "return", "comment"] }).notNull(),
  opinion: text("opinion"),
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  createdAt: integer("created_at").notNull(),
});

export const auditLogs = sqliteTable("audit_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => users.id),
  userName: text("user_name"),
  action: text("action").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  details: text("details"),
  createdAt: integer("created_at").notNull(),
});

export const statistics = sqliteTable("statistics", {
  id: text("id").primaryKey(),
  reportDate: text("report_date").notNull(),
  totalApplications: integer("total_applications").default(0),
  approvedCount: integer("approved_count").default(0),
  rejectedCount: integer("rejected_count").default(0),
  avgReviewTime: real("avg_review_time"),
  totalAmount: real("total_amount").default(0),
  createdAt: integer("created_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type Application = typeof applications.$inferSelect;
export type Attachment = typeof attachments.$inferSelect;
export type RiskTag = typeof riskTags.$inferSelect;
export type ScreeningRule = typeof screeningRules.$inferSelect;
export type ReviewRecord = typeof reviewRecords.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Statistic = typeof statistics.$inferSelect;

export type NewUser = typeof users.$inferInsert;
export type NewApplication = typeof applications.$inferInsert;
export type NewAttachment = typeof attachments.$inferInsert;
export type NewRiskTag = typeof riskTags.$inferInsert;
export type NewScreeningRule = typeof screeningRules.$inferInsert;
export type NewReviewRecord = typeof reviewRecords.$inferInsert;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type NewStatistic = typeof statistics.$inferInsert;
