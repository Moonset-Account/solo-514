import { describe, it, expect } from 'vitest';
import { renderTemplate, extractTemplateVariables } from '../utils/template';
import { generateIdempotentKey, generateMessageId } from '../utils/idempotent';

describe('Template Rendering', () => {
  it('should render template with variables', () => {
    const result = renderTemplate('Hello {{name}}!', { name: 'World' });
    expect(result).toBe('Hello World!');
  });

  it('should extract variables from template', () => {
    const variables = extractTemplateVariables('Hello {{name}}, your {{course}} costs {{amount}}');
    expect(variables).toEqual(['name', 'course', 'amount']);
  });
});

describe('Idempotent Key Generation', () => {
  it('should generate consistent key for same params', () => {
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
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(generateMessageId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('Error Codes', () => {
  it('should have correct error codes', async () => {
    const { ErrorCodes } = await import('../utils/errors');
    expect(ErrorCodes.SUCCESS).toBe(0);
    expect(ErrorCodes.NOT_FOUND).toBe(404001);
    expect(ErrorCodes.UNAUTHORIZED).toBe(401001);
    expect(ErrorCodes.VALIDATION_ERROR).toBe(422001);
    expect(ErrorCodes.FREQUENCY_LIMIT_EXCEEDED).toBe(500301);
    expect(ErrorCodes.SILENT_RULE_ACTIVE).toBe(500302);
  });
});
