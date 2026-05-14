import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').unique().notNull(),
  password: text('password').notNull(),
  role: text('role', { enum: ['admin', 'manager', 'operator'] }).notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const students = sqliteTable('students', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  studentNo: text('student_no').unique().notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  courseName: text('course_name').notNull(),
  expiryDate: text('expiry_date').notNull(),
  remainingDays: integer('remaining_days'),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['active', 'expired', 'renewed'] }).default('active'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`),
});

export const followUpPlans = sqliteTable('follow_up_plans', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  studentId: integer('student_id').references(() => students.id).notNull(),
  planDate: text('plan_date').notNull(),
  windowStart: text('window_start').notNull(),
  windowEnd: text('window_end').notNull(),
  priority: text('priority', { enum: ['high', 'medium', 'low'] }).default('medium'),
  status: text('status', { enum: ['pending', 'in_progress', 'completed', 'cancelled'] }).default('pending'),
  notes: text('notes'),
  assignedTo: integer('assigned_to').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const timeWindows = sqliteTable('time_windows', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  startHour: integer('start_hour').notNull(),
  endHour: integer('end_hour').notNull(),
  days: text('days').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const templates = sqliteTable('templates', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  version: text('version').notNull(),
  subject: text('subject').notNull(),
  content: text('content').notNull(),
  type: text('type', { enum: ['sms', 'email', 'wechat'] }).notNull(),
  variables: text('variables'),
  status: text('status', { enum: ['draft', 'active', 'archived'] }).default('draft'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const messageBatches = sqliteTable('message_batches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  batchNo: text('batch_no').unique().notNull(),
  templateId: integer('template_id').references(() => templates.id),
  totalCount: integer('total_count').default(0),
  successCount: integer('success_count').default(0),
  failedCount: integer('failed_count').default(0),
  status: text('status', { enum: ['pending', 'processing', 'completed', 'cancelled'] }).default('pending'),
  scheduledAt: text('scheduled_at'),
  startedAt: text('started_at'),
  completedAt: text('completed_at'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const messages = sqliteTable('messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  messageId: text('message_id').unique().notNull(),
  batchId: integer('batch_id').references(() => messageBatches.id),
  studentId: integer('student_id').references(() => students.id).notNull(),
  templateId: integer('template_id').references(() => templates.id),
  type: text('type', { enum: ['sms', 'email', 'wechat'] }).notNull(),
  recipient: text('recipient').notNull(),
  subject: text('subject'),
  content: text('content').notNull(),
  idempotentKey: text('idempotent_key').unique(),
  status: text('status', { enum: ['pending', 'sent', 'delivered', 'failed', 'cancelled', 'retried'] }).default('pending'),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  sentAt: text('sent_at'),
  deliveredAt: text('delivered_at'),
  failedAt: text('failed_at'),
  errorMessage: text('error_message'),
  nextRetryAt: text('next_retry_at'),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const receipts = sqliteTable('receipts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  messageId: integer('message_id').references(() => messages.id).notNull(),
  receiptType: text('receipt_type', { enum: ['sent', 'delivered', 'read', 'failed', 'bounced'] }).notNull(),
  receiptData: text('receipt_data'),
  receivedAt: text('received_at').default(sql`CURRENT_TIMESTAMP`),
});

export const silentRules = sqliteTable('silent_rules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  studentId: integer('student_id').references(() => students.id),
  phone: text('phone'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  reason: text('reason'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdBy: integer('created_by').references(() => users.id),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const frequencyPolicies = sqliteTable('frequency_policies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['sms', 'email', 'wechat'] }).notNull(),
  maxPerDay: integer('max_per_day').default(1),
  maxPerWeek: integer('max_per_week').default(3),
  maxPerMonth: integer('max_per_month').default(10),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  action: text('action').notNull(),
  module: text('module').notNull(),
  description: text('description').notNull(),
  userId: integer('user_id').references(() => users.id),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  requestData: text('request_data'),
  responseData: text('response_data'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export const statistics = sqliteTable('statistics', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').unique().notNull(),
  type: text('type', { enum: ['sms', 'email', 'wechat', 'all'] }).default('all'),
  totalSent: integer('total_sent').default(0),
  totalDelivered: integer('total_delivered').default(0),
  totalFailed: integer('total_failed').default(0),
  totalOpened: integer('total_opened').default(0),
  totalRenewed: integer('total_renewed').default(0),
  renewalAmount: real('renewal_amount').default(0),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type FollowUpPlan = typeof followUpPlans.$inferSelect;
export type NewFollowUpPlan = typeof followUpPlans.$inferInsert;
export type TimeWindow = typeof timeWindows.$inferSelect;
export type NewTimeWindow = typeof timeWindows.$inferInsert;
export type Template = typeof templates.$inferSelect;
export type NewTemplate = typeof templates.$inferInsert;
export type MessageBatch = typeof messageBatches.$inferSelect;
export type NewMessageBatch = typeof messageBatches.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type Receipt = typeof receipts.$inferSelect;
export type NewReceipt = typeof receipts.$inferInsert;
export type SilentRule = typeof silentRules.$inferSelect;
export type NewSilentRule = typeof silentRules.$inferInsert;
export type FrequencyPolicy = typeof frequencyPolicies.$inferSelect;
export type NewFrequencyPolicy = typeof frequencyPolicies.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type Statistic = typeof statistics.$inferSelect;
export type NewStatistic = typeof statistics.$inferInsert;
