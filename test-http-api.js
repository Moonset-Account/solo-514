process.env.NODE_ENV = 'test';

const axios = require('axios');
const { server } = require('./dist/server');

const BASE_URL = 'http://localhost:3000/api';
let authToken = '';
let applicationId = '';
let candidateId = '';
let channelId = '';
let reviewId = '';

async function request(method, path, data = null, options = {}) {
  const config = {
    method,
    url: `${BASE_URL}${path}`,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {}),
    },
    ...(data ? { data } : {}),
    ...(options.params ? { params: options.params } : {}),
  };
  return axios(config);
}

async function login(email, password) {
  const res = await request('POST', '/auth/login', { email, password });
  authToken = res.data.data.token;
  return res.data;
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`❌ 断言失败: ${message}`);
  }
  console.log(`  ✅ ${message}`);
}

async function runTests() {
  console.log('='.repeat(80));
  console.log('🧪 HTTP API 自动化测试');
  console.log('='.repeat(80));

  let passed = 0;
  let failed = 0;

  try {
    console.log('\n【1】认证与权限测试');
    
    // 1.1 管理员登录
    console.log('\n1.1 管理员登录');
    let loginRes = await login('admin@example.com', 'admin123');
    assert(loginRes.code === '00000', '登录成功返回正确状态码');
    assert(authToken.length > 0, '获取到有效的 JWT Token');
    passed += 2;

    // 1.2 VIEWER 角色权限 - 不能创建申请
    console.log('\n1.2 VIEWER 角色权限验证');
    await login('viewer@example.com', 'view123');
    try {
      await request('POST', '/applications', {
        idempotencyKey: 'test-viewer-denied',
        candidateId: 'test',
        sourceChannelId: 'test',
        position: '测试',
      });
      throw new Error('应该返回 403');
    } catch (error) {
      assert(error.response.status === 403, 'VIEWER 创建申请返回 403');
      assert(error.response.data.code === 'B0003', '返回正确的权限拒绝错误码 B0003');
      passed += 2;
    }

    // 1.3 未认证访问 - 返回 401
    console.log('\n1.3 未认证访问验证');
    authToken = '';
    try {
      await request('GET', '/applications');
      throw new Error('应该返回 401');
    } catch (error) {
      assert(error.response.status === 401, '未认证访问返回 401');
      assert(error.response.data.code === 'B0001', '返回正确的认证失败错误码 B0001');
      passed += 2;
    }

    // 重新以管理员登录
    await login('admin@example.com', 'admin123');

    console.log('\n【2】候选人管理测试');
    
    // 2.1 创建候选人 - 黑名单姓名"张三"，学历"大专"（会触发规则）
    console.log('\n2.1 创建候选人（触发黑名单和学历规则）');
    const candidateRes = await request('POST', '/candidates', {
      name: '张三',
      idCard: '110101199001011234',
      phone: '13800138000',
      email: 'zhangsan@example.com',
      gender: '男',
      birthDate: '1990-01-01',
      education: '大专',
      address: '北京市朝阳区',
    });
    assert(candidateRes.data.code === '00000', '创建候选人成功');
    candidateId = candidateRes.data.data.id;
    assert(candidateId, '返回有效的候选人ID');
    passed += 2;

    // 2.2 候选人身份证重复 - 错误码
    console.log('\n2.2 候选人身份证重复验证');
    try {
      await request('POST', '/candidates', {
        name: '张三2',
        idCard: '110101199001011234',
        phone: '13800138001',
        email: 'zhangsan2@example.com',
        gender: '男',
        birthDate: '1990-01-01',
        education: '本科',
        address: '北京市海淀区',
      });
      throw new Error('应该返回 409');
    } catch (error) {
      assert(error.response.status === 409, '身份证重复返回 409');
      assert(error.response.data.code === 'E0002', '返回正确的候选人已存在错误码 E0002');
      passed += 2;
    }

    console.log('\n【3】来源渠道测试');
    
    // 3.1 获取渠道列表
    console.log('\n3.1 获取渠道列表');
    const channelsRes = await request('GET', '/channels');
    assert(channelsRes.data.code === '00000', '获取渠道列表成功');
    assert(Array.isArray(channelsRes.data.data), '返回数组格式的渠道列表');
    assert(channelsRes.data.data.length > 0, '渠道列表不为空');
    channelId = channelsRes.data.data[0].id;
    assert(channelId, '获取到有效的渠道ID');
    passed += 4;

    console.log('\n【4】申请管理 - 创建与提交');
    
    // 4.1 创建申请
    console.log('\n4.1 创建申请');
    const idempotencyKey = `test-app-${Date.now()}`;
    const createRes = await request('POST', '/applications', {
      idempotencyKey,
      candidateId,
      sourceChannelId: channelId,
      position: '高级工程师',
      projectName: '测试项目',
      clientName: '测试客户',
    });
    assert(createRes.data.code === '00000', '创建申请成功');
    applicationId = createRes.data.data.id;
    assert(applicationId, '返回有效的申请ID');
    assert(createRes.data.data.status === 'DRAFT', '新建申请状态为 DRAFT');
    passed += 3;

    // 4.2 幂等性测试 - 相同 key 再次创建
    console.log('\n4.2 幂等性验证');
    try {
      await request('POST', '/applications', {
        idempotencyKey,
        candidateId,
        sourceChannelId: channelId,
        position: '高级工程师',
      });
      throw new Error('应该返回 409');
    } catch (error) {
      assert(error.response.status === 409, '重复幂等创建返回 409');
      assert(error.response.data.code === 'D0003', '返回正确的幂等键冲突错误码 D0003');
      passed += 2;
    }

    // 4.3 提交申请
    console.log('\n4.3 提交申请');
    const submitRes = await request('POST', `/applications/${applicationId}/submit`, {});
    assert(submitRes.data.code === '00000', '提交申请成功');
    assert(submitRes.data.data.status === 'SUBMITTED', '提交后状态为 SUBMITTED');
    passed += 2;

    console.log('\n【5】规则筛查与命中结果');
    
    // 5.1 执行筛查
    console.log('\n5.1 执行规则筛查');
    const screenRes = await request('POST', `/screening/${applicationId}/run`, {});
    assert(screenRes.data.code === '00000', '执行筛查成功');
    
    // 5.2 验证筛查返回的具体字段
    const { summary, application } = screenRes.data.data;
    assert(summary, '返回筛查摘要 summary');
    assert(summary.totalScore !== undefined, 'summary 包含 totalScore');
    assert(summary.totalScore > 0, '风险总分大于 0（候选人张三触发黑名单）');
    assert(summary.overallRiskLevel, '返回 overallRiskLevel 不为空');
    assert(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(summary.overallRiskLevel), '风险等级在合法范围内');
    assert(Array.isArray(summary.hitRules), 'hitRules 为数组格式');
    assert(summary.hitRules.length > 0, '有规则被命中');
    assert(Array.isArray(summary.allTags), 'allTags 为数组格式');
    assert(summary.allTags.length > 0, '返回风险标签列表');
    assert(summary.priority !== undefined, '返回优先级 priority');
    passed += 9;

    // 5.3 验证命中规则的具体字段
    console.log('\n5.2 验证命中规则详情');
    const hitRule = summary.hitRules[0];
    assert(hitRule.ruleId, '命中规则包含 ruleId');
    assert(hitRule.ruleName, '命中规则包含 ruleName');
    assert(hitRule.ruleCode, '命中规则包含 ruleCode');
    assert(hitRule.hit === true, 'hit 字段为 true');
    assert(hitRule.riskLevel, '命中规则包含 riskLevel');
    assert(hitRule.riskScore > 0, '命中规则包含 riskScore');
    assert(Array.isArray(hitRule.tags), '命中规则包含 tags 数组');
    passed += 7;

    // 5.4 验证申请状态更新
    assert(application, '返回更新后的申请信息');
    assert(application.status === 'PENDING_REVIEW', '筛查后状态更新为 PENDING_REVIEW');
    assert(application.riskLevel, '申请 riskLevel 字段已填充');
    assert(application.riskScore !== undefined, '申请 riskScore 字段已填充');
    assert(application.riskTags, '申请 riskTags 字段已填充');
    assert(application.priority !== undefined, '申请 priority 字段已填充');
    passed += 6;

    // 5.5 获取筛查结果 API
    console.log('\n5.3 获取筛查结果详情');
    const resultsRes = await request('GET', `/screening/${applicationId}/results`);
    assert(resultsRes.data.code === '00000', '获取筛查结果成功');
    assert(Array.isArray(resultsRes.data.data), '筛查结果为数组');
    assert(resultsRes.data.data.length > 0, '筛查结果记录数大于 0');
    assert(resultsRes.data.data[0].ruleId, '筛查结果关联 ruleId');
    assert(resultsRes.data.data[0].hit === true, 'hit 字段正确');
    passed += 5;

    console.log('\n【6】队列领取与释放');
    
    // 6.1 从队列领取申请
    console.log('\n6.1 从队列领取申请');
    const assignRes = await request('POST', '/applications/queue/assign', {});
    assert(assignRes.data.code === '00000', '领取申请成功');
    assert(Array.isArray(assignRes.data.data), '返回领取的申请数组');
    assert(assignRes.data.data.length > 0, '成功领取到待复核申请');
    const assignedApp = assignRes.data.data[0];
    assert(assignedApp.status === 'UNDER_REVIEW', '领取后状态为 UNDER_REVIEW');
    assert(assignedApp.assignedToId, 'assignedToId 字段已填充');
    passed += 5;

    // 6.2 获取申请详情验证
    console.log('\n6.2 验证领取后状态');
    const detailRes = await request('GET', `/applications/${applicationId}`);
    assert(detailRes.data.data.status === 'UNDER_REVIEW', '申请详情显示 UNDER_REVIEW');
    assert(detailRes.data.data.assignedToId, 'assignedToId 已设置');
    passed += 2;

    // 6.3 释放申请回队列
    console.log('\n6.3 释放申请回队列');
    const releaseRes = await request('POST', '/applications/queue/release', {
      applicationId,
    });
    assert(releaseRes.data.code === '00000', '释放申请成功');
    passed += 1;

    // 6.4 验证释放后状态
    console.log('\n6.4 验证释放后状态');
    const afterReleaseRes = await request('GET', `/applications/${applicationId}`);
    assert(afterReleaseRes.data.data.status === 'PENDING_REVIEW', '释放后状态回到 PENDING_REVIEW');
    assert(afterReleaseRes.data.data.assignedToId === null, 'assignedToId 被清空');
    passed += 2;

    // 6.5 重新领取（给后面复核用）
    await request('POST', '/applications/queue/assign', {});

    console.log('\n【7】人工复核与意见链');
    
    // 7.1 提交复核意见 - 通过
    console.log('\n7.1 提交复核通过意见');
    const reviewRes = await request('POST', `/review/${applicationId}/review`, {
      decision: 'APPROVED',
      comments: '候选人资质符合要求，复核通过',
    });
    assert(reviewRes.data.code === '00000', '提交复核意见成功');
    reviewId = reviewRes.data.data.id;
    assert(reviewId, '返回复核意见ID');
    assert(reviewRes.data.data.decision === 'APPROVED', '复核决定为 APPROVED');
    assert(reviewRes.data.data.comments, '复核意见内容不为空');
    passed += 4;

    // 7.2 验证申请状态已更新
    console.log('\n7.2 验证复核后申请状态');
    const afterReviewRes = await request('GET', `/applications/${applicationId}`);
    assert(afterReviewRes.data.data.status === 'APPROVED', '申请状态更新为 APPROVED');
    passed += 1;

    // 7.3 获取复核意见链
    console.log('\n7.3 获取复核意见链');
    const reviewsRes = await request('GET', `/review/${applicationId}/reviews`);
    assert(reviewsRes.data.code === '00000', '获取意见链成功');
    assert(reviewsRes.data.data.timeline, '返回 timeline 时间线视图');
    assert(reviewsRes.data.data.threaded, '返回 threaded 嵌套视图');
    assert(Array.isArray(reviewsRes.data.data.timeline), 'timeline 为数组格式');
    assert(reviewsRes.data.data.timeline.length >= 1, '时间线中有至少一条意见');
    const firstReview = reviewsRes.data.data.timeline[0];
    assert(firstReview.id, '意见包含 id');
    assert(firstReview.reviewerId, '意见包含 reviewerId');
    assert(firstReview.decision, '意见包含 decision');
    assert(firstReview.comments, '意见包含 comments');
    passed += 8;

    console.log('\n【8】驳回重提流程');
    
    // 8.1 创建新的申请用于驳回测试
    console.log('\n8.1 创建驳回测试申请');
    const rejectAppRes = await request('POST', '/applications', {
      idempotencyKey: `test-reject-${Date.now()}`,
      candidateId,
      sourceChannelId: channelId,
      position: '测试工程师',
      projectName: '驳回测试项目',
      clientName: '测试客户',
    });
    const rejectAppId = rejectAppRes.data.data.id;
    await request('POST', `/applications/${rejectAppId}/submit`, {});
    await request('POST', `/screening/${rejectAppId}/run`, {});
    await request('POST', '/applications/queue/assign', {});
    passed += 1;

    // 8.2 提交驳回意见
    console.log('\n8.2 提交驳回意见');
    const rejectRes = await request('POST', `/review/${rejectAppId}/review`, {
      decision: 'REJECTED',
      comments: '候选人工作经验不足，需要补充3年以上相关经验证明',
    });
    assert(rejectRes.data.code === '00000', '驳回申请成功');
    assert(rejectRes.data.data.decision === 'REJECTED', '复核决定为 REJECTED');
    passed += 2;

    // 8.3 验证驳回后状态
    console.log('\n8.3 验证驳回后状态');
    const afterRejectRes = await request('GET', `/applications/${rejectAppId}`);
    assert(afterRejectRes.data.data.status === 'REJECTED', '申请状态更新为 REJECTED');
    passed += 1;

    console.log('\n【9】分页查询与过滤');
    
    // 9.1 带分页和状态过滤的查询
    console.log('\n9.1 分页查询与状态过滤');
    const pageRes = await request('GET', '/applications', null, {
      params: {
        page: 1,
        pageSize: 10,
        status: 'APPROVED',
      },
    });
    assert(pageRes.data.code === '00000', '分页查询成功');
    assert(pageRes.data.data.page === 1, '返回正确的页码');
    assert(pageRes.data.data.pageSize === 10, '返回正确的每页数量');
    assert(pageRes.data.data.total !== undefined, '返回总数 total');
    assert(Array.isArray(pageRes.data.data.data), '返回 data 数组');
    passed += 5;

    console.log('\n【10】导出功能测试');
    
    // 10.1 导出申请数据
    console.log('\n10.1 导出申请数据');
    const exportRes = await request('POST', '/applications/export', {
      format: 'json',
    });
    assert(exportRes.data.code === '00000', '导出成功');
    assert(exportRes.data.data.format === 'json', '返回格式为 json');
    assert(exportRes.data.data.count !== undefined, '返回导出数量 count');
    assert(exportRes.data.data.count > 0, '导出数据数量大于 0');
    assert(Array.isArray(exportRes.data.data.data), '返回导出数据数组');
    passed += 5;

    console.log('\n【11】统计报表测试');
    
    // 11.1 获取仪表盘统计数据
    console.log('\n11.1 获取仪表盘统计');
    const statsRes = await request('GET', '/audit/statistics/dashboard');
    assert(statsRes.data.code === '00000', '获取统计成功');
    assert(statsRes.data.data.overview, '返回 overview 概览数据');
    assert(statsRes.data.data.overview.total !== undefined, 'overview 包含 total 总数');
    assert(statsRes.data.data.overview.pending !== undefined, 'overview 包含 pending 待审核');
    assert(statsRes.data.data.overview.approved !== undefined, 'overview 包含 approved 已通过');
    assert(statsRes.data.data.overview.rejected !== undefined, 'overview 包含 rejected 已驳回');
    assert(statsRes.data.data.overview.todayNew !== undefined, 'overview 包含 todayNew 今日新增');
    assert(Array.isArray(statsRes.data.data.riskDistribution), '返回 riskDistribution 风险分布');
    assert(Array.isArray(statsRes.data.data.sourceChannelStats), '返回 sourceChannelStats 渠道统计');
    assert(Array.isArray(statsRes.data.data.recentActivity), '返回 recentActivity 最近活动');
    passed += 10;

    console.log('\n【12】错误码边界测试');
    
    // 12.1 申请不存在
    console.log('\n12.1 申请不存在错误');
    try {
      await request('GET', '/applications/non-existent-id');
      throw new Error('应该返回 404');
    } catch (error) {
      assert(error.response.status === 404, '申请不存在返回 404');
      assert(error.response.data.code === 'D0001', '返回正确的错误码 D0001');
      passed += 2;
    }

    // 12.2 候选人不存在
    console.log('\n12.2 候选人不存在错误');
    try {
      await request('POST', '/applications', {
        idempotencyKey: `test-error-${Date.now()}`,
        candidateId: 'non-existent-candidate',
        sourceChannelId: channelId,
        position: '测试',
      });
      throw new Error('应该返回 404');
    } catch (error) {
      assert(error.response.status === 404, '候选人不存在返回 404');
      assert(error.response.data.code === 'E0001', '返回正确的错误码 E0001');
      passed += 2;
    }

    // 12.3 状态不合法 - 已通过的申请不能再提交
    console.log('\n12.3 状态流转不合法错误');
    try {
      await request('POST', `/applications/${applicationId}/submit`, {});
      throw new Error('应该返回 400');
    } catch (error) {
      assert(error.response.status === 400, '状态不合法返回 400');
      assert(error.response.data.code === 'D0002', '返回正确的错误码 D0002');
      passed += 2;
    }

    console.log('\n' + '='.repeat(80));
    console.log('📊 HTTP API 测试结果汇总');
    console.log('='.repeat(80));
    console.log(`总计: ${passed + failed} 个测试点`);
    console.log(`✅ 通过: ${passed}`);
    console.log(`❌ 失败: ${failed}`);
    console.log(`📈 通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(80));

    if (failed === 0) {
      console.log('\n🎉 所有 HTTP API 测试通过！');
      return 0;
    } else {
      console.log('\n⚠️  部分测试失败，请检查上述输出');
      return 1;
    }

  } catch (error) {
    console.error('\n❌ 测试执行失败:', error.message);
    if (error.response) {
      console.error('响应状态:', error.response.status);
      console.error('响应数据:', JSON.stringify(error.response.data, null, 2));
    }
    return 1;
  } finally {
    await server.close();
  }
}

// 运行测试
(async () => {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  console.log('🧹 清理测试数据库...');
  await prisma.$transaction([
    prisma.review.deleteMany(),
    prisma.screenResult.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.application.deleteMany(),
    prisma.candidate.deleteMany(),
  ]);
  console.log('✅ 数据库清理完成');

  await server.listen({ port: 3000 });
  console.log('🚀 测试服务器已启动: http://localhost:3000\n');

  const exitCode = await runTests();
  await prisma.$disconnect();
  process.exit(exitCode);
})();
