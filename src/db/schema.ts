import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  password: text('password').notNull(),
  role: text('role', { enum: ['admin', 'staff', 'nurse'] }).notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  email: text('email'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const elders = sqliteTable('elders', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  gender: text('gender', { enum: ['male', 'female', 'other'] }).notNull(),
  birthDate: integer('birth_date', { mode: 'timestamp' }),
  idCard: text('id_card').unique(),
  roomNumber: text('room_number'),
  bedNumber: text('bed_number'),
  healthStatus: text('health_status'),
  emergencyContact: text('emergency_contact'),
  emergencyPhone: text('emergency_phone'),
  status: text('status', { enum: ['active', 'discharged', 'deceased'] }).default('active'),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const familyMembers = sqliteTable('family_members', {
  id: text('id').primaryKey(),
  elderId: text('elder_id').notNull().references(() => elders.id),
  name: text('name').notNull(),
  relation: text('relation').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  isPrimaryContact: integer('is_primary_contact', { mode: 'boolean' }).default(false),
  notificationPreference: text('notification_preference', { enum: ['sms', 'email', 'both'] }).default('sms'),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const visitAppointments = sqliteTable('visit_appointments', {
  id: text('id').primaryKey(),
  elderId: text('elder_id').notNull().references(() => elders.id),
  familyMemberId: text('family_member_id').notNull().references(() => familyMembers.id),
  plannedDate: integer('planned_date', { mode: 'timestamp' }).notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  visitorCount: integer('visitor_count').default(1),
  visitType: text('visit_type', { enum: ['in_person', 'video'] }).default('in_person'),
  status: text('status', { enum: ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'] }).default('pending'),
  checkInTime: integer('check_in_time', { mode: 'timestamp' }),
  checkOutTime: integer('check_out_time', { mode: 'timestamp' }),
  notes: text('notes'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => ({
  elderIdx: index('appointment_elder_idx').on(table.elderId),
  dateIdx: index('appointment_date_idx').on(table.plannedDate),
}));

export const timeWindows = sqliteTable('time_windows', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  dayOfWeek: integer('day_of_week').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  maxVisitors: integer('max_visitors').default(10),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const followUpPlans = sqliteTable('follow_up_plans', {
  id: text('id').primaryKey(),
  elderId: text('elder_id').notNull().references(() => elders.id),
  templateId: text('template_id').references(() => notificationTemplates.id),
  planType: text('plan_type', { enum: ['visit_reminder', 'health_check', 'family_contact'] }).notNull(),
  frequency: text('frequency', { enum: ['once', 'daily', 'weekly', 'monthly'] }).notNull(),
  startDate: integer('start_date', { mode: 'timestamp' }).notNull(),
  endDate: integer('end_date', { mode: 'timestamp' }),
  nextRunTime: integer('next_run_time', { mode: 'timestamp' }).notNull(),
  status: text('status', { enum: ['active', 'paused', 'completed', 'cancelled'] }).default('active'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const notificationTemplates = sqliteTable('notification_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ['visit_reminder', 'appointment_confirmed', 'appointment_cancelled', 'health_alert', 'general'] }).notNull(),
  channel: text('channel', { enum: ['sms', 'email', 'push'] }).notNull(),
  version: integer('version').default(1),
  subject: text('subject'),
  content: text('content').notNull(),
  variables: text('variables', { mode: 'json' }),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => ({
  typeIdx: index('template_type_idx').on(table.type),
}));

export const notificationLogs = sqliteTable('notification_logs', {
  id: text('id').primaryKey(),
  idempotencyKey: text('idempotency_key').unique(),
  templateId: text('template_id').references(() => notificationTemplates.id),
  appointmentId: text('appointment_id').references(() => visitAppointments.id),
  elderId: text('elder_id').references(() => elders.id),
  familyMemberId: text('family_member_id').references(() => familyMembers.id),
  channel: text('channel', { enum: ['sms', 'email', 'push'] }).notNull(),
  recipient: text('recipient').notNull(),
  subject: text('subject'),
  content: text('content').notNull(),
  renderedContent: text('rendered_content'),
  status: text('status', { enum: ['pending', 'sending', 'sent', 'delivered', 'failed', 'cancelled', 'revoked'] }).default('pending'),
  scheduledAt: integer('scheduled_at', { mode: 'timestamp' }),
  sentAt: integer('sent_at', { mode: 'timestamp' }),
  retryCount: integer('retry_count').default(0),
  maxRetries: integer('max_retries').default(3),
  errorMessage: text('error_message'),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => ({
  idempotencyIdx: index('idempotency_idx').on(table.idempotencyKey),
  statusIdx: index('notification_status_idx').on(table.status),
}));

export const deliveryReceipts = sqliteTable('delivery_receipts', {
  id: text('id').primaryKey(),
  notificationId: text('notification_id').notNull().references(() => notificationLogs.id),
  status: text('status', { enum: ['delivered', 'read', 'clicked', 'bounced', 'failed', 'unknown'] }).notNull(),
  providerResponse: text('provider_response'),
  receivedAt: integer('received_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
  metadata: text('metadata', { mode: 'json' }),
});

export const retryQueue = sqliteTable('retry_queue', {
  id: text('id').primaryKey(),
  notificationId: text('notification_id').notNull().references(() => notificationLogs.id),
  scheduledAt: integer('scheduled_at', { mode: 'timestamp' }).notNull(),
  retryNumber: integer('retry_number').default(1),
  status: text('status', { enum: ['pending', 'processing', 'completed', 'cancelled'] }).default('pending'),
  processedAt: integer('processed_at', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const silenceRules = sqliteTable('silence_rules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  familyMemberId: text('family_member_id').references(() => familyMembers.id),
  elderId: text('elder_id').references(() => elders.id),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  daysOfWeek: text('days_of_week', { mode: 'json' }),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id'),
  userId: text('user_id').references(() => users.id),
  ipAddress: text('ip_address'),
  oldValue: text('old_value', { mode: 'json' }),
  newValue: text('new_value', { mode: 'json' }),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
}, (table) => ({
  userIdx: index('audit_user_idx').on(table.userId),
  actionIdx: index('audit_action_idx').on(table.action),
}));

export const frequencyPolicies = sqliteTable('frequency_policies', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  channel: text('channel', { enum: ['sms', 'email', 'push', 'all'] }).notNull(),
  maxPerHour: integer('max_per_hour'),
  maxPerDay: integer('max_per_day').default(10),
  maxPerWeek: integer('max_per_week'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdBy: text('created_by').references(() => users.id),
  createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`CURRENT_TIMESTAMP`),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Elder = typeof elders.$inferSelect;
export type NewElder = typeof elders.$inferInsert;
export type FamilyMember = typeof familyMembers.$inferSelect;
export type NewFamilyMember = typeof familyMembers.$inferInsert;
export type VisitAppointment = typeof visitAppointments.$inferSelect;
export type NewVisitAppointment = typeof visitAppointments.$inferInsert;
export type TimeWindow = typeof timeWindows.$inferSelect;
export type NewTimeWindow = typeof timeWindows.$inferInsert;
export type FollowUpPlan = typeof followUpPlans.$inferSelect;
export type NewFollowUpPlan = typeof followUpPlans.$inferInsert;
export type NotificationTemplate = typeof notificationTemplates.$inferSelect;
export type NewNotificationTemplate = typeof notificationTemplates.$inferInsert;
export type NotificationLog = typeof notificationLogs.$inferSelect;
export type NewNotificationLog = typeof notificationLogs.$inferInsert;
export type DeliveryReceipt = typeof deliveryReceipts.$inferSelect;
export type NewDeliveryReceipt = typeof deliveryReceipts.$inferInsert;
export type RetryQueueItem = typeof retryQueue.$inferSelect;
export type NewRetryQueueItem = typeof retryQueue.$inferInsert;
export type SilenceRule = typeof silenceRules.$inferSelect;
export type NewSilenceRule = typeof silenceRules.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type FrequencyPolicy = typeof frequencyPolicies.$inferSelect;
export type NewFrequencyPolicy = typeof frequencyPolicies.$inferInsert;
