import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { db } from '../db';
import { users, students, templates } from '../db/schema';
import { eq } from 'drizzle-orm';
import { renderTemplate, extractTemplateVariables, validateTemplateVariables } from '../utils/template';
import { generateIdempotentKey, generateMessageId } from '../utils/idempotent';

describe('Template Rendering', () => {
  it('should render template with variables', () => {
    const template = 'Hello {{name}}, your course {{courseName}} expires on {{expiryDate}}';
    const result = renderTemplate(template, {
      name: '张三',
      courseName: '英语提高班',
      expiryDate: '2025-02-01',
    });
    expect(result).toBe('Hello 张三, your course 英语提高班 expires on 2025-02-01');
  });

  it('should extract variables from template', () => {
    const template = 'Hello {{name}}, your course {{courseName}} costs {{amount}}';
    const variables = extractTemplateVariables(template);
    expect(variables).toEqual(['name', 'courseName', 'amount']);
  });

  it('should validate template variables', () => {
    const template = 'Hello {{name}}, your course {{courseName}}';
    const validation = validateTemplateVariables(template, { name: '张三', courseName: '英语提高班' });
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
  it('should generate consistent idempotent key', () => {
    const key1 = generateIdempotentKey(1, 1, 'sms');
    const key2 = generateIdempotentKey(1, 1, 'sms');
    expect(key1).toBe(key2);
  });

  it('should generate different keys for different params', () => {
    const key1 = generateIdempotentKey(1, 1, 'sms');
    const key2 = generateIdempotentKey(2, 1, 'sms');
    expect(key1).not.toBe(key2);
  });

  it('should generate unique message IDs', () => {
    const id1 = generateMessageId();
    const id2 = generateMessageId();
    expect(id1).not.toBe(id2);
    expect(id1).toMatch(/^MSG_\d+_/);
  });
});

describe('Database Operations', () => {
  beforeAll(async () => {
    try {
      const existing = await db.select().from(users).where(eq(users.username, 'testuser')).get();
      if (existing) {
        await db.delete(users).where(eq(users.id, existing.id));
      }
    } catch (e) {}
  });

  it('should create user', async () => {
    const newUser = {
      username: 'testuser',
      password: 'testpass',
      role: 'operator' as const,
    };
    const result = await db.insert(users).values(newUser).returning().get();
    expect(result.username).toBe('testuser');
    expect(result.role).toBe('operator');
  });

  it('should create student', async () => {
    const newStudent = {
      studentNo: 'T001',
      name: '测试学员',
      phone: '13900139001',
      courseName: '测试课程',
      expiryDate: '2025-06-01T00:00:00.000Z',
      remainingDays: 100,
      amount: 999,
      status: 'active' as const,
      createdBy: 1,
    };
    const result = await db.insert(students).values(newStudent).returning().get();
    expect(result.studentNo).toBe('T001');
    expect(result.name).toBe('测试学员');
  });

  it('should create template', async () => {
    const newTemplate = {
      name: '测试模板',
      version: 'v1.0',
      subject: '测试主题',
      content: '测试内容 {{name}}',
      type: 'sms' as const,
      status: 'active' as const,
      createdBy: 1,
    };
    const result = await db.insert(templates).values(newTemplate).returning().get();
    expect(result.name).toBe('测试模板');
    expect(result.type).toBe('sms');
  });
});

describe('Error Codes', () => {
  it('should have correct error codes', () => {
    const { ErrorCodes } = require('../utils/errors');
    expect(ErrorCodes.SUCCESS).toBe(0);
    expect(ErrorCodes.NOT_FOUND).toBe(404001);
    expect(ErrorCodes.UNAUTHORIZED).toBe(401001);
    expect(ErrorCodes.FORBIDDEN).toBe(403001);
    expect(ErrorCodes.VALIDATION_ERROR).toBe(422001);
    expect(ErrorCodes.IDEMPOTENT_KEY_EXISTS).toBe(409002);
    expect(ErrorCodes.FREQUENCY_LIMIT_EXCEEDED).toBe(500301);
  });
});
