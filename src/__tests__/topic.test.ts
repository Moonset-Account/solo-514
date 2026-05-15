import request from 'supertest';
import express from 'express';
import topicRoutes from '../routes/topicRoutes';
import authRoutes from '../routes/authRoutes';
import auditRoutes from '../routes/auditRoutes';
import reportRoutes from '../routes/reportRoutes';
import { errorHandler } from '../middleware/errorHandler';

const app = express();
app.use(express.json());
app.use('/api/topics', topicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/reports', reportRoutes);
app.use(errorHandler);

describe('=== 出版社选题申报审核API完整测试 ===', () => {
  let adminToken: string;
  let topicId: string;
  let topicIdForReject: string;

  describe('1. 用户认证与权限控制测试', () => {
    it('1.1 应该成功登录获取token', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({
          username: 'testadmin',
          password: 'password123'
        });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      adminToken = res.body.data.token;
      expect(adminToken).toBeDefined();
    });

    it('1.2 应该拒绝未授权访问 - 无token', async () => {
      const res = await request(app).get('/api/topics');
      expect(res.body.error?.code).toBe('UNAUTHORIZED');
    });

    it('1.3 应该正确返回错误码', async () => {
      const res = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer invalid-token`)
        .send({ title: 'test' });
      expect(res.body.error?.code).toBe('UNAUTHORIZED');
    });
  });

  describe('2. 选题管理与幂等提交测试', () => {
    it('2.1 应该成功创建选题', async () => {
      const idempotencyKey = 'test-key-' + Date.now();
      const res = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '人工智能实战指南',
          description: '详细讲解AI应用开发实战',
          author: '张教授',
          wordCount: 50000,
          category: '计算机科学',
          idempotencyKey
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      topicId = res.body.data.id;
    });

    it('2.2 应该支持幂等提交 - 重复key返回冲突', async () => {
      const idempotencyKey = 'unique-test-' + Date.now();
      await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '测试幂等',
          description: '幂等测试',
          author: '测试',
          idempotencyKey
        });
      
      const res = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '测试幂等重复',
          description: '幂等测试',
          author: '测试',
          idempotencyKey
        });
      expect(res.body.error?.code).toBe('DUPLICATE_SUBMISSION');
    });

    it('2.3 应该获取选题详情 - 状态回查', async () => {
      const res = await request(app)
        .get(`/api/topics/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('DRAFT');
      expect(res.body.data.title).toBe('人工智能实战指南');
    });

    it('2.4 应该成功提交选题审核', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicId}/submit`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('SUBMITTED');
    });

    it('2.5 应该拒绝已提交选题重复提交 - 状态转换校验', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicId}/submit`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.body.error?.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('3. 分页查询与条件过滤测试', () => {
    beforeAll(async () => {
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/topics')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            title: `批量选题${i}`,
            description: '批量创建测试',
            author: '批量作者'
          });
      }
    });

    it('3.1 应该支持分页查询', async () => {
      const res = await request(app)
        .get('/api/topics?page=1&limit=3')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.pagination.page).toBe(1);
      expect(res.body.data.pagination.limit).toBe(3);
    });

    it('3.2 应该支持按状态过滤', async () => {
      const res = await request(app)
        .get('/api/topics?status=DRAFT')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      res.body.data.topics.forEach((topic: any) => {
        expect(topic.status).toBe('DRAFT');
      });
    });

    it('3.3 应该支持搜索过滤', async () => {
      const res = await request(app)
        .get('/api/topics')
        .query({ search: '人工智能' })
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.topics.length).toBeGreaterThan(0);
    });
  });

  describe('4. 规则初筛、风险标签命中测试', () => {
    it('4.1 应该获取所有筛选规则', async () => {
      const res = await request(app)
        .get('/api/topics/rules')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('4.2 应该成功执行规则初筛', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicId}/screen`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.screenResult.passed).toBeDefined();
      expect(res.body.data.screenResult.score).toBeDefined();
    });

    it('4.3 规则初筛后应该命中风险标签', async () => {
      const res = await request(app)
        .get(`/api/topics/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.body.data.riskTags).toBeDefined();
    });

    it('4.4 规则初筛后应该更新风险等级', async () => {
      const res = await request(app)
        .get(`/api/topics/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.body.data.riskLevel).toBeDefined();
    });

    it('4.5 应该拒绝对非提交状态选题执行初筛', async () => {
      const draftTopic = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '草稿状态测试',
          description: '测试',
          author: '测试'
        });
      
      const res = await request(app)
        .post(`/api/topics/${draftTopic.body.data.id}/screen`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.body.error?.code).toBe('INVALID_STATUS_TRANSITION');
    });
  });

  describe('5. 队列领取与释放测试', () => {
    beforeAll(async () => {
      const topicRes = await request(app)
        .post('/api/topics')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '队列测试选题',
          description: '测试队列领取释放',
          author: '测试作者'
        });
      topicIdForReject = topicRes.body.data.id;
      await request(app)
        .post(`/api/topics/${topicIdForReject}/submit`)
        .set('Authorization', `Bearer ${adminToken}`);
      await request(app)
        .post(`/api/topics/${topicIdForReject}/screen`)
        .set('Authorization', `Bearer ${adminToken}`);
    });

    it('5.1 应该成功领取选题', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicIdForReject}/claim`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REVIEWING');
    });

    it('5.2 应该成功释放选题', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicIdForReject}/release`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).not.toBe('REVIEWING');
    });
  });

  describe('6. 人工复核流转测试', () => {
    beforeAll(async () => {
      await request(app)
        .post(`/api/topics/${topicIdForReject}/claim`)
        .set('Authorization', `Bearer ${adminToken}`);
    });

    it('6.1 应该成功提交审核意见', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicIdForReject}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          comment: '选题内容质量良好，符合出版要求',
          isApproved: true
        });
      expect(res.status).toBe(201);
      expect(res.body.data.comment).toBe('选题内容质量良好，符合出版要求');
    });

    it('6.2 应该成功获取审核历史 - 意见链', async () => {
      const res = await request(app)
        .get(`/api/topics/${topicIdForReject}/review-history`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('7. 驳回重提流程测试', () => {
    it('7.1 应该成功驳回选题并允许重提', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicIdForReject}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allowResubmit: true
        });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('RESUBMITTED');
    });

    it('7.2 应该允许编辑被驳回的选题', async () => {
      const res = await request(app)
        .put(`/api/topics/${topicIdForReject}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: '队列测试选题-修订版',
          description: '根据审核意见修改后的版本',
          author: '测试作者'
        });
      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('队列测试选题-修订版');
    });

    it('7.3 应该允许重新提交被驳回的选题', async () => {
      const res = await request(app)
        .post(`/api/topics/${topicIdForReject}/submit`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('SUBMITTED');
    });
  });

  describe('8. 审计日志测试', () => {
    it('8.1 应该成功获取审计日志列表', async () => {
      const res = await request(app)
        .get('/api/audit?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.logs)).toBe(true);
    });

    it('8.2 应该记录选题创建操作', async () => {
      const res = await request(app)
        .get(`/api/audit/topic/${topicId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });

  describe('9. 统计报表测试', () => {
    it('9.1 应该成功获取统计数据', async () => {
      const res = await request(app)
        .get('/api/reports/statistics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.total).toBeDefined();
      expect(Array.isArray(res.body.data.byStatus)).toBe(true);
    });
  });

  describe('10. 数据导出测试', () => {
    it('10.1 应该成功导出JSON格式数据', async () => {
      const res = await request(app)
        .get('/api/reports/export?format=json')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('10.2 应该成功导出Excel格式数据', async () => {
      const res = await request(app)
        .get('/api/reports/export')
        .query({ format: 'xlsx' })
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body).toBeDefined();
    });
  });

  describe('11. 批量操作测试', () => {
    let idsToDelete: string[] = [];

    beforeAll(async () => {
      for (let i = 0; i < 3; i++) {
        const res = await request(app)
          .post('/api/topics')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            title: `批量删除测试${i}`,
            description: '测试批量删除',
            author: '测试'
          });
        idsToDelete.push(res.body.data.id);
      }
    });

    it('11.1 应该成功批量删除选题', async () => {
      const res = await request(app)
        .post('/api/topics/batch/delete')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ids: idsToDelete
        });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});