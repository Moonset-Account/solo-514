process.env.NODE_ENV = 'test';

const axios = require('axios');
const fastify = require('./dist/server');

async function runTest() {
  const app = await fastify.buildServer();
  await app.listen({ port: 3000 });
  console.log('🚀 启动测试服务器...');
  console.log('✅ 服务器已启动\n');

  const baseURL = 'http://localhost:3000/api';
  const uniqueId = Date.now();
  console.log(`Unique ID: ${uniqueId}\n`);

  let token = '';
  let applicationId = '';
  let candidateId = '';
  let channelId = '';
  let reviewId = '';

  try {
    // 1. 登录
    console.log('1. 登录...');
    const loginRes = await axios.post(`${baseURL}/auth/login', {
      email: 'admin@example.com',
      password: 'password',
    });
    console.log(`登录状态: ${loginRes.status}`);
    token = loginRes.data.data.token;
    console.log(`Token: OK\n');

    const headers = { Authorization: `Bearer ${token}` };

    // 2. 创建候选人
    console.log('2. 创建候选人...');
    const candidateRes = await axios.post(
      `${baseURL}/candidates`,
      {
        name: `测试候选人 ${uniqueId}`,
        idCard: `ID${uniqueId}`,
        phone: `138000${(uniqueId % 1000000)
          .toString()
          .padStart(6, '0')}`,
        email: `candidate${uniqueId}@example.com`,
        gender: 'MALE',
        birthDate: '1990-01-01',
        currentCity: '北京',
      },
      { headers }
    );
    console.log(`创建候选人状态: ${candidateRes.status}`);
    candidateId = candidateRes.data.data.id;
    console.log(`候选人ID: ${candidateId}\n`);

    // 3. 获取渠道
    console.log('3. 获取渠道...');
    const channelsRes = await axios.get(`${baseURL}/source-channels`, { headers });
    console.log(`获取渠道状态: ${channelsRes.status}`);
    channelId = channelsRes.data.data[0].id;
    console.log(`渠道ID: ${channelId}\n`);

    // 4. 创建申请
    console.log('4. 创建申请...');
    const createRes = await axios.post(
      `${baseURL}/applications`,
      {
        idempotencyKey: `key-${uniqueId}`,
        candidateId: candidateId,
        sourceChannelId: channelId,
        position: '高级工程师',
        projectName: '测试项目',
        clientName: '测试客户',
      },
      { headers }
    );
    console.log(`创建申请状态: ${createRes.status}`);
    applicationId = createRes.data.data.id;
    console.log(`申请ID: ${applicationId}`);
    console.log(`当前状态: ${createRes.data.data.status}\n`);

    // 5. 提交申请
    console.log('5. 提交申请...');
    const submitRes = await axios.post(`${baseURL}/applications/${applicationId}/submit`, null, {
      headers,
    });
    console.log(`提交申请状态: ${submitRes.status}`);
    console.log(`提交后状态: ${submitRes.data.data.status}\n`);

    // 6. 执行筛查
    console.log('6. 执行筛查...');
    const screenRes = await axios.post(`${baseURL}/screening/${applicationId}/run`, null, {
      headers,
    });
    console.log(`筛查状态: ${screenRes.status}`);
    console.log(`筛查后状态: ${screenRes.data.data.status}`);
    console.log(`风险等级: ${screenRes.data.data.riskLevel}\n`);

    // 7. 获取申请详情检查状态
    console.log('7. 获取申请详情...');
    const detailRes = await axios.get(`${baseURL}/applications/${applicationId}`, { headers });
    console.log(`详情状态: ${detailRes.status}`);
    console.log(`当前状态: ${detailRes.data.data.status}`);
    console.log(`分配给: ${detailRes.data.data.assignedToId}\n`);

    // 8. 领取申请
    console.log('8. 从队列领取申请...');
    const assignRes = await axios.post(
      `${baseURL}/applications/queue/assign`,
      { limit: 1 },
      { headers }
    );
    console.log(`领取状态: ${assignRes.status}`);
    console.log(`领取到的申请: ${assignRes.data.data.length}`);
    if (assignRes.data.data.length > 0) {
      console.log(`领取申请ID: ${assignRes.data.data[0].id}`);
      console.log(`领取后状态: ${assignRes.data.data[0].status}\n`);
    }

    // 9. 再次获取申请详情
    console.log('9. 再次获取申请详情...');
    const detailRes2 = await axios.get(`${baseURL}/applications/${applicationId}`, { headers });
    console.log(`当前状态: ${detailRes2.data.data.status}`);
    console.log(`分配给: ${detailRes2.data.data.assignedToId}\n`);

    // 10. 查看所有PENDING_REVIEW申请
    console.log('10. 查看所有PENDING_REVIEW申请...');
    const pendingRes = await axios.get(`${baseURL}/applications?status=PENDING_REVIEW`, { headers });
    console.log(`数量: ${pendingRes.data.data.length}`);

    // 11. 提交复核意见 - 通过
    console.log('\n11. 提交复核意见 - 通过...');
    const reviewRes = await axios.post(
      `${baseURL}/review/${applicationId}/review`,
      {
        decision: 'APPROVED',
        comments: '复核通过，候选人资质符合要求',
      },
      { headers }
    );
    console.log(`复核状态: ${reviewRes.status}`);
    reviewId = reviewRes.data.data.id;
    console.log(`复核意见ID: ${reviewId}`);
    console.log(`复核决定: ${reviewRes.data.data.decision}\n`);

    // 12. 检查复核意见链
    console.log('12. 获取复核意见链...');
    const reviewsRes = await axios.get(`${baseURL}/review/${applicationId}/reviews`, { headers });
    console.log(`意见链状态: ${reviewsRes.status}`);
    console.log(`时间线数量: ${reviewsRes.data.data.timeline.length}`);
    console.log(`嵌套结构数量: ${reviewsRes.data.data.threaded.length}\n`);

    // 13. 测试驳回重提流程
    console.log('13. 测试驳回重提流程...');
    // 先创建一个新申请用于测试驳回
    const uniqueId2 = Date.now() + 1;
    const candidateRes2 = await axios.post(
      `${baseURL}/candidates`,
      {
        name: `驳回测试 ${uniqueId2}`,
        idCard: `ID${uniqueId2}`,
        phone: `139000${(uniqueId2 % 1000000)
          .toString()
          .padStart(6, '0')}`,
        email: `candidate${uniqueId2}@example.com',
        gender: 'FEMALE',
        birthDate: '1995-05-15',
        currentCity: '上海',
      },
      { headers }
    );
    const candidateId2 = candidateRes2.data.data.id;

    const createRes2 = await axios.post(
      `${baseURL}/applications`,
      {
        idempotencyKey: `key-${uniqueId2}`,
        candidateId: candidateId2,
        sourceChannelId: channelId,
        position: '测试工程师',
        projectName: '测试项目2',
        clientName: '测试客户2',
      },
      { headers }
    );
    const applicationId2 = createRes2.data.data.id;

    await axios.post(`${baseURL}/applications/${applicationId2}/submit`, null, { headers });
    await axios.post(`${baseURL}/screening/${applicationId2}/run`, null, { headers });
    await axios.post(
      `${baseURL}/applications/queue/assign`,
      { limit: 1 },
      { headers }
    );

    // 驳回
    console.log('  执行驳回...');
    const rejectRes = await axios.post(
      `${baseURL}/review/${applicationId2}/review`,
      {
        decision: 'REJECTED',
        comments: '候选人资质不符合要求，需要补充材料',
      },
      { headers }
    );
    console.log(`  驳回状态: ${rejectRes.status}`);
    console.log(`  驳回后状态: ${rejectRes.data.data.decision}\n`);

    // 14. 测试导出功能
    console.log('14. 测试导出功能...');
    const exportRes = await axios.get(`${baseURL}/applications/export?format=json`, { headers });
    console.log(`导出状态: ${exportRes.status}`);
    console.log(`导出数据条数: ${exportRes.data.data ? exportRes.data.data.length}\n`);

    // 15. 测试统计报表
    console.log('15. 测试统计报表...');
    const statsRes = await axios.get(`${baseURL}/statistics/dashboard`, { headers });
    console.log(`统计状态: ${statsRes.status}`);
    console.log(`总申请数: ${statsRes.data.data.totalApplications}`);
    console.log(`待复核数: ${statsRes.data.data.pendingReview}`);
    console.log(`已通过数: ${statsRes.data.data.approved}`);
    console.log(`已驳回数: ${statsRes.data.data.rejected}\n`);

    // 16. 测试分页和过滤
    console.log('16. 测试分页和过滤...');
    const pageRes = await axios.get(`${baseURL}/applications?page=1&pageSize=10&status=APPROVED`, {
      headers,
    });
    console.log(`分页状态: ${pageRes.status}`);
    console.log(`当前页: ${pageRes.data.data.page}`);
    console.log(`每页数量: ${pageRes.data.data.pageSize}`);
    console.log(`总数量: ${pageRes.data.data.total}`);

    console.log('\n✅ 所有测试通过!');
  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    if (error.response) {
      console.error('响应状态:', error.response.status);
      console.error('响应数据:', JSON.stringify(error.response.data, null, 2));
    }
  } finally {
    await app.close();
    console.log('\n👋 服务器已关闭');
    process.exit(0);
  }
}

runTest();
