import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { ApplicationService } from '../services/application.service';

describe('ApplicationService', () => {
  const testUser = {
    id: 'test-user-001',
    name: '测试用户',
    role: 'APPLICANT',
    permissions: [],
  };

  it('should create a new application', async () => {
    const result = await ApplicationService.create({
      deviceName: '测试血糖仪',
      deviceType: '二类医疗器械',
      applicant: '测试公司',
      sourceChannel: '网上申报系统',
      createdBy: testUser.id,
      userName: testUser.name,
    });

    expect(result).toBeDefined();
    expect(result.application).toBeDefined();
    expect(result.application.deviceName).toBe('测试血糖仪');
    expect(result.application.status).toBe('DRAFT');
  });

  it('should handle idempotency key', async () => {
    const idempotencyKey = 'test-idempotency-12345';
    
    const result1 = await ApplicationService.create({
      deviceName: '测试血压计',
      deviceType: '二类医疗器械',
      applicant: '测试公司',
      sourceChannel: '网上申报系统',
      idempotencyKey,
      createdBy: testUser.id,
      userName: testUser.name,
    });

    const result2 = await ApplicationService.create({
      deviceName: '测试血压计',
      deviceType: '二类医疗器械',
      applicant: '测试公司',
      sourceChannel: '网上申报系统',
      idempotencyKey,
      createdBy: testUser.id,
      userName: testUser.name,
    });

    expect(result2.isDuplicate).toBe(true);
    expect(result1.application.id).toBe(result2.application.id);
  });

  it('should list applications with pagination', async () => {
    const result = await ApplicationService.list({
      page: 1,
      pageSize: 10,
    });

    expect(result).toBeDefined();
    expect(result.data).toBeInstanceOf(Array);
    expect(result.total).toBeGreaterThanOrEqual(0);
  });
});
