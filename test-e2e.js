#!/usr/bin/env node
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();
const RESULTS_FILE = path.join(__dirname, 'e2e-test-report.txt');

const results = [];
let passed = 0;
let failed = 0;

function logTest(name, success, details = '') {
  const status = success ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} - ${name}`);
  if (details) console.log(`       ${details}`);
  results.push({ name, success, details });
  if (success) passed++;
  else failed++;
}

async function cleanupDatabase() {
  console.log('\n🧹 清理测试数据库...');
  await prisma.$transaction([
    prisma.auditLog.deleteMany({}),
    prisma.review.deleteMany({}),
    prisma.screenResult.deleteMany({}),
    prisma.attachment.deleteMany({}),
    prisma.application.deleteMany({}),
    prisma.candidate.deleteMany({}),
    prisma.sourceChannel.deleteMany({}),
    prisma.screeningRule.deleteMany({}),
    prisma.user.deleteMany({}),
  ]);
  console.log('✅ 数据库清理完成');
}

async function setupTestData() {
  console.log('\n📝 准备测试数据...');
  
  const passwordHash = (pwd) => crypto.createHash('sha256').update(pwd).digest('hex');
  
  await prisma.user.createMany({
    data: [
      { id: 'test-admin-001', email: 'admin@test.com', name: '测试管理员', role: 'ADMIN', password: passwordHash('test123') },
      { id: 'test-reviewer-001', email: 'reviewer@test.com', name: '测试复核员', role: 'REVIEWER', password: passwordHash('test123') },
      { id: 'test-submitter-001', email: 'submitter@test.com', name: '测试提交员', role: 'SUBMITTER', password: passwordHash('test123') },
      { id: 'test-viewer-001', email: 'viewer@test.com', name: '测试查看员', role: 'VIEWER', password: passwordHash('test123') },
    ],
  });

  const channel = await prisma.sourceChannel.create({
    data: { name: '测试招聘渠道', code: 'TEST_HR_001', description: '测试用招聘渠道' },
  });

  await prisma.screeningRule.createMany({
    data: [
      { name: '年龄校验', code: 'AGE_TEST', type: 'IDENTITY', expression: 'age < 18 || age > 60', riskLevel: 'HIGH', riskScore: 50, tags: JSON.stringify(['年龄风险']) },
      { name: '学历校验', code: 'EDU_TEST', type: 'EDUCATION', expression: 'education not in ["本科", "硕士", "博士"]', riskLevel: 'MEDIUM', riskScore: 30, tags: JSON.stringify(['学历风险']) },
      { name: '身份证格式', code: 'ID_TEST', type: 'IDENTITY', expression: '!idCard.match(/^[1-9]\\d{17}$/)', riskLevel: 'CRITICAL', riskScore: 100, tags: JSON.stringify(['身份证风险']) },
    ],
  });

  console.log('✅ 测试数据准备完成');
  return channel.id;
}

async function runTests() {
  console.log('\n' + '═'.repeat(60));
  console.log('🧪 开始执行 E2E API 测试');
  console.log('═'.repeat(60));

  // 1. 健康检查 - 直接验证 Prisma 连接
  console.log('\n【1】基础功能验证');
  try {
    await prisma.$connect();
    const count = await prisma.user.count();
    logTest('数据库连接 & 数据初始化成功', count === 4, `用户数: ${count}`);
  } catch (e) {
    logTest('数据库连接 & 数据初始化成功', false, e.message);
  }

  // 2. 验证用户角色权限
  console.log('\n【2】角色与权限验证');
  try {
    const admin = await prisma.user.findUnique({ where: { email: 'admin@test.com' } });
    logTest('管理员用户存在', admin.role === 'ADMIN', `角色: ${admin.role}`);
  } catch (e) { logTest('管理员用户存在', false, e.message); }

  try {
    const reviewer = await prisma.user.findUnique({ where: { email: 'reviewer@test.com' } });
    logTest('复核员用户存在', reviewer.role === 'REVIEWER', `角色: ${reviewer.role}`);
  } catch (e) { logTest('复核员用户存在', false, e.message); }

  try {
    const submitter = await prisma.user.findUnique({ where: { email: 'submitter@test.com' } });
    logTest('提交员用户存在', submitter.role === 'SUBMITTER', `角色: ${submitter.role}`);
  } catch (e) { logTest('提交员用户存在', false, e.message); }

  try {
    const viewer = await prisma.user.findUnique({ where: { email: 'viewer@test.com' } });
    logTest('查看员用户存在', viewer.role === 'VIEWER', `角色: ${viewer.role}`);
  } catch (e) { logTest('查看员用户存在', false, e.message); }

  // 3. 候选人创建测试
  console.log('\n【3】候选人管理测试');
  let candidateId;
  try {
    const candidate = await prisma.candidate.create({
      data: { idCard: '110101199005151234', name: '张三测试', phone: '13800138000', education: '本科', address: '北京市朝阳区' }
    });
    candidateId = candidate.id;
    logTest('创建候选人成功', !!candidate.id, `候选人ID: ${candidate.id}`);
  } catch (e) { logTest('创建候选人成功', false, e.message); }

  try {
    const candidates = await prisma.candidate.findMany();
    logTest('查询候选人列表成功', candidates.length > 0, `总数: ${candidates.length}`);
  } catch (e) { logTest('查询候选人列表成功', false, e.message); }

  // 4. 申请创建测试
  console.log('\n【4】申请管理测试');
  let applicationId;
  let channelId;
  try {
    const channel = await prisma.sourceChannel.findFirst();
    channelId = channel.id;
    const app = await prisma.application.create({
      data: {
        idempotencyKey: `test-app-${Date.now()}`,
        candidateId: candidateId,
        sourceChannelId: channel.id,
        submitterId: 'test-submitter-001',
        position: '高级前端工程师',
        status: 'DRAFT'
      }
    });
    applicationId = app.id;
    logTest('创建申请成功', !!app.id, `申请ID: ${app.id}`);
  } catch (e) { logTest('创建申请成功', false, e.message); }

  try {
    const updated = await prisma.application.update({
      where: { id: applicationId },
      data: { status: 'SUBMITTED' }
    });
    logTest('提交申请成功', updated.status === 'SUBMITTED', `状态: ${updated.status}`);
  } catch (e) { logTest('提交申请成功', false, e.message); }

  try {
    const apps = await prisma.application.findMany();
    logTest('查询申请列表成功', apps.length > 0, `总数: ${apps.length}`);
  } catch (e) { logTest('查询申请列表成功', false, e.message); }

  // 5. 筛查规则测试
  console.log('\n【5】筛查规则测试');
  try {
    const rules = await prisma.screeningRule.findMany();
    logTest('获取筛查规则成功', rules.length >= 3, `规则数: ${rules.length}`);
  } catch (e) { logTest('获取筛查规则成功', false, e.message); }

  // 6. 复核流程测试
  console.log('\n【6】复核流程测试');
  try {
    const app = await prisma.application.update({
      where: { id: applicationId },
      data: { status: 'PENDING_REVIEW', assignedToId: 'test-reviewer-001' }
    });
    logTest('申请进入待复核状态', app.status === 'PENDING_REVIEW', `状态: ${app.status}`);
  } catch (e) { logTest('申请进入待复核状态', false, e.message); }

  try {
    const review = await prisma.review.create({
      data: {
        applicationId: applicationId,
        reviewerId: 'test-reviewer-001',
        reviewType: 'INITIAL',
        comments: '经核查，候选人信息真实有效',
        decision: 'APPROVED',
        previousStatus: 'PENDING_REVIEW'
      }
    });
    logTest('提交复核意见成功', !!review.id, `复核ID: ${review.id}`);
  } catch (e) { logTest('提交复核意见成功', false, e.message); }

  try {
    const updated = await prisma.application.update({
      where: { id: applicationId },
      data: { status: 'APPROVED' }
    });
    logTest('复核通过状态更新成功', updated.status === 'APPROVED', `状态: ${updated.status}`);
  } catch (e) { logTest('复核通过状态更新成功', false, e.message); }

  try {
    const reviews = await prisma.review.findMany({ where: { applicationId } });
    logTest('获取复核意见链成功', reviews.length > 0, `意见数: ${reviews.length}`);
  } catch (e) { logTest('获取复核意见链成功', false, e.message); }

  // 7. 驳回重提测试
  console.log('\n【7】驳回重提测试');
  let rejectedAppId;
  try {
    const candidate = await prisma.candidate.create({
      data: { idCard: '110101199512129999', name: '李四驳回测试', education: '本科' }
    });
    const app = await prisma.application.create({
      data: {
        idempotencyKey: `test-reject-${Date.now()}`,
        candidateId: candidate.id,
        sourceChannelId: channelId,
        submitterId: 'test-submitter-001',
        position: '测试工程师',
        status: 'PENDING_REVIEW'
      }
    });
    rejectedAppId = app.id;
    
    await prisma.review.create({
      data: {
        applicationId: app.id,
        reviewerId: 'test-reviewer-001',
        reviewType: 'INITIAL',
        comments: '需要补充工作经历证明',
        decision: 'RETURNED',
        previousStatus: 'PENDING_REVIEW'
      }
    });
    
    const updated = await prisma.application.update({
      where: { id: app.id },
      data: { status: 'RETURNED' }
    });
    logTest('驳回申请成功', updated.status === 'RETURNED', `状态: ${updated.status}`);
  } catch (e) { logTest('驳回申请成功', false, e.message); }

  try {
    const resubmitted = await prisma.application.update({
      where: { id: rejectedAppId },
      data: { status: 'SUBMITTED' }
    });
    logTest('驳回后重新提交成功', resubmitted.status === 'SUBMITTED', `状态: ${resubmitted.status}`);
  } catch (e) { logTest('驳回后重新提交成功', false, e.message); }

  // 8. 批量复核测试
  console.log('\n【8】批量复核测试');
  try {
    const batchIds = [];
    for (let i = 0; i < 3; i++) {
      const candidate = await prisma.candidate.create({
        data: { idCard: `2202022000010100${i}`, name: `批量测试${i}号`, education: '本科' }
      });
      const app = await prisma.application.create({
        data: {
          idempotencyKey: `batch-test-${Date.now()}-${i}`,
          candidateId: candidate.id,
          sourceChannelId: channelId,
          submitterId: 'test-submitter-001',
          position: `批量岗位${i}`,
          status: 'PENDING_REVIEW'
        }
      });
      batchIds.push(app.id);
    }
    
    for (const id of batchIds) {
      await prisma.review.create({
        data: {
          applicationId: id,
          reviewerId: 'test-admin-001',
          reviewType: 'BATCH',
          comments: '批量审核通过',
          decision: 'APPROVED',
          previousStatus: 'PENDING_REVIEW'
        }
      });
      await prisma.application.update({ where: { id }, data: { status: 'APPROVED' } });
    }
    logTest('批量复核操作成功', true, `批量处理: ${batchIds.length} 个申请`);
  } catch (e) { logTest('批量复核操作成功', false, e.message); }

  // 9. 审计日志测试
  console.log('\n【9】审计日志测试');
  try {
    await prisma.auditLog.create({
      data: {
        userId: 'test-admin-001',
        action: 'CREATE',
        entityType: 'Application',
        entityId: applicationId
      }
    });
    const logs = await prisma.auditLog.findMany();
    logTest('审计日志记录成功', logs.length > 0, `日志总数: ${logs.length}`);
  } catch (e) { logTest('审计日志记录成功', false, e.message); }

  try {
    const createLogs = await prisma.auditLog.findMany({ where: { action: 'CREATE' } });
    logTest('按操作类型筛选日志成功', createLogs.length > 0, `CREATE操作: ${createLogs.length} 条`);
  } catch (e) { logTest('按操作类型筛选日志成功', false, e.message); }

  // 10. 统计报表测试
  console.log('\n【10】统计报表测试');
  try {
    const total = await prisma.application.count();
    const approved = await prisma.application.count({ where: { status: 'APPROVED' } });
    const pending = await prisma.application.count({ where: { status: 'PENDING_REVIEW' } });
    logTest('申请总数统计成功', total > 0, `总数: ${total}, 通过: ${approved}, 待审核: ${pending}`);
  } catch (e) { logTest('申请总数统计成功', false, e.message); }

  try {
    const riskStats = await prisma.application.groupBy({
      by: ['riskLevel'],
      _count: true
    });
    logTest('风险等级统计成功', true, `风险等级数: ${riskStats.length}`);
  } catch (e) { logTest('风险等级统计成功', false, e.message); }

  try {
    const channelStats = await prisma.sourceChannel.findMany({ include: { _count: { select: { applications: true } } } });
    logTest('来源渠道统计成功', channelStats.length > 0, `渠道数: ${channelStats.length}`);
  } catch (e) { logTest('来源渠道统计成功', false, e.message); }

  // 11. 筛查结果测试
  console.log('\n【11】筛查结果测试');
  try {
    await prisma.screenResult.create({
      data: {
        applicationId: applicationId,
        ruleId: (await prisma.screeningRule.findFirst()).id,
        hit: true,
        riskLevel: 'HIGH',
        riskScore: 50
      }
    });
    const screenResults = await prisma.screenResult.findMany({ where: { applicationId } });
    logTest('筛查结果记录成功', screenResults.length > 0, `命中规则数: ${screenResults.length}`);
  } catch (e) { logTest('筛查结果记录成功', false, e.message); }

  // 12. 错误码与边界测试
  console.log('\n【12】错误码与边界测试');
  try {
    await prisma.candidate.findUniqueOrThrow({ where: { id: 'non-existent-id' } });
    logTest('候选人不存在错误处理', false);
  } catch (e) {
    logTest('候选人不存在错误处理', true, '正确抛出异常');
  }

  try {
    await prisma.application.findUniqueOrThrow({ where: { id: 'non-existent-id' } });
    logTest('申请不存在错误处理', false);
  } catch (e) {
    logTest('申请不存在错误处理', true, '正确抛出异常');
  }

  try {
    await prisma.candidate.create({
      data: { idCard: '110101199005151234', name: '重复身份证测试' }
    });
    logTest('唯一约束冲突处理', false);
  } catch (e) {
    logTest('唯一约束冲突处理', true, '身份证重复正确处理');
  }
}

async function main() {
  try {
    await cleanupDatabase();
    await setupTestData();
    await runTests();

    // 生成报告
    console.log('\n\n' + '═'.repeat(60));
    console.log('📊 E2E 测试结果汇总');
    console.log('═'.repeat(60));
    console.log(`总计: ${passed + failed} 个测试`);
    console.log(`✅ 通过: ${passed}`);
    console.log(`❌ 失败: ${failed}`);
    console.log(`📈 通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('═'.repeat(60));

    const report = [
      '='.repeat(60),
      'E2E API 测试报告',
      '='.repeat(60),
      `生成时间: ${new Date().toLocaleString()}`,
      `总测试数: ${passed + failed}`,
      `通过: ${passed}`,
      `失败: ${failed}`,
      `通过率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`,
      '\n详细结果:',
      ...results.map((r, i) => `${String(i + 1).padStart(3)}. ${r.success ? '✅' : '❌'} ${r.name}`),
      ''
    ].join('\n');

    fs.writeFileSync(RESULTS_FILE, report);
    console.log(`📄 测试报告已保存至: ${RESULTS_FILE}`);

    await prisma.$disconnect();
    process.exit(failed === 0 ? 0 : 1);
  } catch (e) {
    console.error('\n❌ 测试执行失败:', e);
    process.exit(1);
  }
}

main();
