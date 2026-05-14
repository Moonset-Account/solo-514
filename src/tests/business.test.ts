import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { db } from '../db';
import { eq, and, desc, sql } from 'drizzle-orm';
import { users, students, templates, messages, silentRules, frequencyPolicies, auditLogs } from '../db/schema';
import { renderTemplate, extractTemplateVariables, validateTemplateVariables } from '../utils/template';
import { generateIdempotentKey, generateMessageId } from '../utils/idempotent';

describe('Template Rendering', () => {
  it('should render template with student variables', () => {
    const student = {
      name: '张三',
      courseName: '英语提高班',
      expiryDate: '2025-06-01',
      remainingDays: 30,
      amount: 2999,
    };
    const template = '尊敬的{{name}}学员，您的{{courseName}}将于{{expiryDate}}到期，续费金额{{amount}}元';
    const result = renderTemplate(template, student);
    expect(result).toBe('尊敬的张三学员，您的英语提高班将于2025-06-01到期，续费金额2999元');
  });

  it('should extract variables from template', () => {
    const template = 'Hello {{name}}, your course {{courseName}} costs {{amount}}';
    const variables = extractTemplateVariables(template);
    expect(variables).toEqual(['name', 'courseName', 'amount']);
  });

  it('should validate all variables present', () => {
    const template = 'Hello {{name}}, your course {{courseName}}';
    const validation = validateTemplateVariables(template, { name: '张三', courseName: '英语班' });
    expect(validation.valid).toBe(true);
    expect(validation.missing).toEqual([]);
  });

  it('should detect missing variables', () => {
    const template = 'Hello {{name}}, your course {{courseName}}';
    const validation = validateTemplateVariables(template, { name: '张三' });
    expect(validation.valid).toBe(false);
    expect(validation.missing).toEqual(['courseName']);
  });
});

describe('Idempotent Key Generation', () => {
  it('should generate consistent key for same params', () => {
    const key1 = generateIdempotentKey(1, 1, 'sms');
    const key2 = generateIdempotentKey(1, 1, 'sms');
    expect(key1).toBe(key2);
  });

  it('should generate different keys for different templates', () => {
    const key1 = generateIdempotentKey(1, 1, 'sms');
    const key2 = generateIdempotentKey(2, 1, 'sms');
    expect(key1).not.toBe(key2);
  });

  it('should generate different keys for different students', () => {
    const key1 = generateIdempotentKey(1, 1, 'sms');
    const key2 = generateIdempotentKey(1, 2, 'sms');
    expect(key1).not.toBe(key2);
  });

  it('should generate unique message IDs', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(generateMessageId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('Frequency Policy', () => {
  it('should create frequency policy correctly', async () => {
    const policy = await db
      .insert(frequencyPolicies)
      .values({
        name: '短信频控测试',
        type: 'sms',
        maxPerDay: 3,
        maxPerWeek: 10,
        maxPerMonth: 30,
        isActive: true,
      })
      .returning()
      .get();

    expect(policy.name).toBe('短信频控测试');
    expect(policy.maxPerDay).toBe(3);
  });
});

describe('Silent Rules', () => {
  it('should create silent rule correctly', async () => {
    const now = new Date();
    const rule = await db
      .insert(silentRules)
      .values({
        name: '测试静默期',
        studentId: 1,
        startDate: now.toISOString(),
        endDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        isActive: true,
      })
      .returning()
      .get();

    expect(rule.name).toBe('测试静默期');
  });
});

describe('Message Status Flow', () => {
  it('should transition from pending to sent', async () => {
    const student = await db
      .insert(students)
      .values({
        studentNo: 'TEST001',
        name: '测试学员',
        phone: '13800138000',
        courseName: '测试课程',
        expiryDate: new Date().toISOString(),
        remainingDays: 30,
        amount: 999,
        status: 'active',
        createdBy: 1,
      })
      .returning()
      .get();

    const template = await db
      .insert(templates)
      .values({
        name: '测试模板',
        version: 'v1.0',
        subject: '测试主题',
        content: '测试内容 {{name}}',
        type: 'sms',
        status: 'active',
        createdBy: 1,
      })
      .returning()
      .get();

    const message = await db
      .insert(messages)
      .values({
        messageId: generateMessageId(),
        studentId: student.id,
        templateId: template.id,
        type: 'sms',
        recipient: '13800138000',
        subject: '测试主题',
        content: renderTemplate(template.content, student),
        idempotentKey: generateIdempotentKey(template.id, student.id, 'sms'),
        status: 'pending',
        maxRetries: 3,
        createdBy: 1,
      })
      .returning()
      .get();

    expect(message.status).toBe('pending');

    const sent = await db
      .update(messages)
      .set({ status: 'sent', sentAt: new Date().toISOString() })
      .where(eq(messages.id, message.id))
      .returning()
      .get();

    expect(sent.status).toBe('sent');
    expect(sent.sentAt).toBeDefined();

    const delivered = await db
      .update(messages)
      .set({ status: 'delivered', deliveredAt: new Date().toISOString() })
      .where(eq(messages.id, message.id))
      .returning()
      .get();

    expect(delivered.status).toBe('delivered');
  });

  it('should handle failed message and retry', async () => {
    const student = await db
      .insert(students)
      .values({
        studentNo: 'TEST002',
        name: '测试学员2',
        phone: '13800138001',
        courseName: '测试课程',
        expiryDate: new Date().toISOString(),
        remainingDays: 30,
        amount: 999,
        status: 'active',
        createdBy: 1,
      })
      .returning()
      .get();

    const template = await db
      .insert(templates)
      .values({
        name: '测试模板2',
        version: 'v1.0',
        subject: '测试主题',
        content: '测试内容 {{name}}',
        type: 'sms',
        status: 'active',
        createdBy: 1,
      })
      .returning()
      .get();

    const failed = await db
      .insert(messages)
      .values({
        messageId: generateMessageId(),
        studentId: student.id,
        templateId: template.id,
        type: 'sms',
        recipient: '13800138001',
        content: renderTemplate(template.content, student),
        idempotentKey: generateIdempotentKey(template.id, student.id, 'sms'),
        status: 'failed',
        retryCount: 0,
        maxRetries: 3,
        createdBy: 1,
      })
      .returning()
      .get();

    expect(failed.status).toBe('failed');
    expect(failed.retryCount).toBe(0);

    const retried = await db
      .update(messages)
      .set({ status: 'retried', retryCount: 1, sentAt: new Date().toISOString() })
      .where(eq(messages.id, failed.id))
      .returning()
      .get();

    expect(retried.status).toBe('retried');
    expect(retried.retryCount).toBe(1);
  });
});

describe('Audit Logging', () => {
  it('should create audit log for actions', async () => {
    await db.insert(auditLogs).values({
      action: 'TEST_ACTION',
      module: 'TEST',
      description: '测试审计日志',
      userId: 1,
      createdAt: new Date().toISOString(),
    });

    const logs = await db.select().from(auditLogs).where(eq(auditLogs.action, 'TEST_ACTION'));
    expect(logs.length).toBeGreaterThan(0);
  });
});

describe('User Roles', () => {
  it('should have correct role enum', async () => {
    const admin = await db
      .insert(users)
      .values({
        username: 'testadmin',
        password: 'testpass',
        role: 'admin',
      })
      .returning()
      .get();

    expect(admin.role).toBe('admin');

    const manager = await db
      .insert(users)
      .values({
        username: 'testmanager',
        password: 'testpass',
        role: 'manager',
      })
      .returning()
      .get();

    expect(manager.role).toBe('manager');
  });
});

describe('Template Status', () => {
  it('should support draft, active, archived statuses', async () => {
    const draft = await db
      .insert(templates)
      .values({
        name: '草稿模板',
        version: 'v0.1',
        subject: '草稿',
        content: '草稿内容',
        type: 'sms',
        status: 'draft',
        createdBy: 1,
      })
      .returning()
      .get();

    expect(draft.status).toBe('draft');

    const activated = await db
      .update(templates)
      .set({ status: 'active' })
      .where(eq(templates.id, draft.id))
      .returning()
      .get();

    expect(activated.status).toBe('active');

    const archived = await db
      .update(templates)
      .set({ status: 'archived' })
      .where(eq(templates.id, draft.id))
      .returning()
      .get();

    expect(archived.status).toBe('archived');
  });
});

describe('Student Lifecycle', () => {
  it('should transition student status correctly', async () => {
    const student = await db
      .insert(students)
      .values({
        studentNo: 'LIFE001',
        name: '生命周期测试',
        phone: '13900139000',
        courseName: '测试课程',
        expiryDate: new Date().toISOString(),
        remainingDays: 30,
        amount: 1999,
        status: 'active',
        createdBy: 1,
      })
      .returning()
      .get();

    expect(student.status).toBe('active');

    const expired = await db
      .update(students)
      .set({ status: 'expired', remainingDays: 0 })
      .where(eq(students.id, student.id))
      .returning()
      .get();

    expect(expired.status).toBe('expired');

    const renewed = await db
      .update(students)
      .set({ status: 'renewed' })
      .where(eq(students.id, student.id))
      .returning()
      .get();

    expect(renewed.status).toBe('renewed');
  });
});
