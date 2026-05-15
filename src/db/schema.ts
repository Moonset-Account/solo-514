import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const applications = sqliteTable('applications', {
  id: text('id').primaryKey(),
  applicationNo: text('application_no').unique().notNull(),
  deviceName: text('device_name').notNull(),
  deviceType: text('device_type').notNull(),
  applicant: text('applicant').notNull(),
  sourceChannel: text('source_channel').notNull(),
  status: text('status', {
    enum: ['DRAFT', 'SUBMITTED', 'SCREENING', 'PENDING_REVIEW', 'UNDER_REVIEW', 'REJECTED', 'APPROVED', 'RE_SUBMITTED']
  }).default('DRAFT').notNull(),
  priority: integer('priority').default(0),
  riskLevel: text('risk_level', {
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
  }).default('MEDIUM'),
  submittedAt: integer('submitted_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
  createdBy: text('created_by').notNull(),
  assignedTo: text('assigned_to'),
  idempotencyKey: text('idempotency_key').unique(),
});

export const attachments = sqliteTable('attachments', {
  id: text('id').primaryKey(),
  applicationId: text('application_id').references(() => applications.id).notNull(),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(),
  fileSize: integer('file_size').notNull(),
  fileUrl: text('file_url').notNull(),
  category: text('category').notNull(),
  uploadedAt: integer('uploaded_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
  uploadedBy: text('uploaded_by').notNull(),
});

export const riskTags = sqliteTable('risk_tags', {
  id: text('id').primaryKey(),
  applicationId: text('application_id').references(() => applications.id).notNull(),
  tagName: text('tag_name').notNull(),
  tagCategory: text('tag_category').notNull(),
  severity: text('severity', {
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
  }).notNull(),
  ruleId: text('rule_id').notNull(),
  matchedField: text('matched_field'),
  matchedValue: text('matched_value'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
});

export const screeningRules = sqliteTable('screening_rules', {
  id: text('id').primaryKey(),
  ruleName: text('rule_name').unique().notNull(),
  ruleDescription: text('rule_description').notNull(),
  ruleType: text('rule_type').notNull(),
  condition: text('condition').notNull(),
  action: text('action').notNull(),
  priority: integer('priority').default(0),
  isActive: integer('is_active').default(1),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
});

export const reviewComments = sqliteTable('review_comments', {
  id: text('id').primaryKey(),
  applicationId: text('application_id').references(() => applications.id).notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  commentType: text('comment_type', {
    enum: ['REQUEST_INFO', 'REJECTION', 'APPROVAL', 'NOTE', 'CORRECTION']
  }).notNull(),
  content: text('content').notNull(),
  status: text('status', {
    enum: ['OPEN', 'ADDRESSED', 'CLOSED']
  }).default('OPEN'),
  parentId: text('parent_id'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
  addressedAt: integer('addressed_at', { mode: 'timestamp' }),
});

export const statusHistory = sqliteTable('status_history', {
  id: text('id').primaryKey(),
  applicationId: text('application_id').references(() => applications.id).notNull(),
  fromStatus: text('from_status'),
  toStatus: text('to_status').notNull(),
  changedBy: text('changed_by').notNull(),
  changedAt: integer('changed_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
  reason: text('reason'),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  details: text('details'),
  ipAddress: text('ip_address'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').unique().notNull(),
  name: text('name').notNull(),
  role: text('role', {
    enum: ['APPLICANT', 'REVIEWER', 'ADMIN', 'AUDITOR']
  }).notNull(),
  permissions: text('permissions'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
});

export const queueItems = sqliteTable('queue_items', {
  id: text('id').primaryKey(),
  applicationId: text('application_id').references(() => applications.id).unique().notNull(),
  queueName: text('queue_name').notNull(),
  status: text('status', {
    enum: ['PENDING', 'CLAIMED', 'PROCESSING', 'COMPLETED']
  }).default('PENDING'),
  claimedBy: text('claimed_by'),
  claimedAt: integer('claimed_at', { mode: 'timestamp' }),
  completedAt: integer('completed_at', { mode: 'timestamp' }),
  priority: integer('priority').default(0),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(strftime('%s', 'now'))`),
});

export type Application = typeof applications.$inferSelect;
export type NewApplication = typeof applications.$inferInsert;
export type Attachment = typeof attachments.$inferSelect;
export type NewAttachment = typeof attachments.$inferInsert;
export type RiskTag = typeof riskTags.$inferSelect;
export type NewRiskTag = typeof riskTags.$inferInsert;
export type ScreeningRule = typeof screeningRules.$inferSelect;
export type NewScreeningRule = typeof screeningRules.$inferInsert;
export type ReviewComment = typeof reviewComments.$inferSelect;
export type NewReviewComment = typeof reviewComments.$inferInsert;
export type StatusHistory = typeof statusHistory.$inferSelect;
export type NewStatusHistory = typeof statusHistory.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type QueueItem = typeof queueItems.$inferSelect;
export type NewQueueItem = typeof queueItems.$inferInsert;
