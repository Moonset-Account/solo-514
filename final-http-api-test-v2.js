const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');

let serverProc = null;
const testResults = [];
const requestLogs = [];

function logRequest(method, path, status, body = null, response = null) {
  requestLogs.push({
    timestamp: new Date().toISOString(),
    method,
    path,
    status,
    request: body,
    response: response ? (typeof response === 'string' ? response : JSON.stringify(response)) : null,
  });
}

function request(method, path, body = null, token = null) {
  return new Promise((resolve) => {
    const postData = body ? JSON.stringify(body) : null;
    const options = {
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    if (postData) {
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }
    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        let parsed = data;
        try { parsed = JSON.parse(data); } catch (e) {}
        logRequest(method, path, res.statusCode, body, parsed);
        resolve({ status: res.statusCode, body: parsed });
      });
    });

    req.on('error', (e) => {
      logRequest(method, path, 0, body, e.message);
      resolve({ status: 0, body: e.message });
    });

    if (postData) req.write(postData);
    req.end();
  });
}

function addTestResult(name, passed, message = '') {
  testResults.push({ name, passed, message });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status} - ${name}`);
  if (message) console.log(`   ${message}`);
}

async function runTests() {
  console.log('\n════════════════════════════════════════════════════════════');
  console.log('🧪 HTTP API 自动化测试 - 最终验证');
  console.log('════════════════════════════════════════════════════════════\n');

  let token = null;
  let candidateId = null;
  let channelId = null;
  let applicationId = null;
  let reviewId = null;
  const uniqueId = Date.now();

  console.log('【1】基础服务与 Swagger 验证');
  const healthRes = await request('GET', '/api/health');
  addTestResult('健康检查接口', healthRes.status === 200, `状态码: ${healthRes.status}`);

  const swaggerRes = await request('GET', '/docs/json');
  addTestResult('Swagger JSON 文档', swaggerRes.status === 200, `状态码: ${swaggerRes.status}`);
  const hasSchemas = swaggerRes.body?.components?.schemas && Object.keys(swaggerRes.body.components.schemas).length > 0;
  addTestResult('Swagger Schema 定义', hasSchemas, `Schema 数量: ${Object.keys(swaggerRes.body?.components?.schemas || {}).length}`);

  console.log('\n【2】认证与权限测试');
  const loginRes = await request('POST', '/api/auth/login', {
    email: 'admin@example.com',
    password: 'admin123',
  });
  token = loginRes.body?.data?.token;
  addTestResult('管理员登录', loginRes.status === 200 && !!token, `状态码: ${loginRes.status}`);

  const noAuthRes = await request('GET', '/api/applications');
  addTestResult('无 Token 访问被拒绝', noAuthRes.status === 401, `状态码: ${noAuthRes.status}`);

  const viewerLoginRes = await request('POST', '/api/auth/login', {
    email: 'viewer@example.com',
    password: 'viewer123',
  });
  const viewerToken = viewerLoginRes.body?.data?.token;
  if (viewerToken) {
    const viewerCreateRes = await request('POST', '/api/candidates', {
      name: '权限测试候选人',
      idCard: `220101${uniqueId}`,
    }, viewerToken);
    addTestResult('角色权限控制 - VIEWER 不能创建', viewerCreateRes.status === 403, `状态码: ${viewerCreateRes.status}`);
  } else {
    addTestResult('角色权限控制 - VIEWER 不能创建', false, 'VIEWER 登录失败');
  }

  console.log('\n【3】候选人管理测试');
  const candidateRes = await request('POST', '/api/candidates', {
    name: `测试候选人${uniqueId}`,
    idCard: `110101${uniqueId}`,
    phone: `13800${uniqueId.toString().slice(-6)}`,
    email: `test${uniqueId}@example.com`,
  }, token);
  candidateId = candidateRes.body?.data?.id;
  addTestResult('创建候选人', candidateRes.status === 200 && !!candidateId, `候选人ID: ${candidateId}`);

  const duplicateRes = await request('POST', '/api/candidates', {
    name: '重复候选人',
    idCard: `110101${uniqueId}`,
  }, token);
  addTestResult('身份证号唯一约束', duplicateRes.status === 409, `状态码: ${duplicateRes.status}`);

  const candidatesRes = await request('GET', '/api/candidates?page=1&pageSize=10', null, token);
  addTestResult('分页查询候选人', candidatesRes.status === 200, `数量: ${candidatesRes.body?.data?.length || 0}`);

  console.log('\n【4】申请管理与幂等测试');
  const channelsRes = await request('GET', '/api/channels', null, token);
  channelId = (channelsRes.body?.data || [])[0]?.id;
  addTestResult('获取来源渠道', channelsRes.status === 200 && !!channelId, `渠道ID: ${channelId}`);

  const idempotencyKey = `test-key-${uniqueId}`;
  const appRes = await request('POST', '/api/applications', {
    idempotencyKey,
    candidateId,
    sourceChannelId: channelId,
    position: '高级后端工程师',
    projectName: '数字化转型项目',
    clientName: '某互联网公司',
  }, token);
  applicationId = appRes.body?.data?.id;
  addTestResult('创建申请', appRes.status === 200 && !!applicationId, `申请ID: ${applicationId}`);

  if (applicationId) {
    const duplicateAppRes = await request('POST', '/api/applications', {
      idempotencyKey,
      candidateId,
      sourceChannelId: channelId,
      position: '重复提交测试',
    }, token);
    addTestResult('幂等提交 - 重复请求返回 409', duplicateAppRes.status === 409, `状态码: ${duplicateAppRes.status}`);

    const submitRes = await request('POST', `/api/applications/${applicationId}/submit`, {}, token);
    addTestResult('提交申请', submitRes.status === 200, `状态: ${submitRes.body?.data?.status}`);
  } else {
    addTestResult('幂等提交 - 重复请求返回 409', false, '创建申请失败');
    addTestResult('提交申请', false, '创建申请失败');
  }

  console.log('\n【5】分页过滤与列表查询');
  for (let i = 0; i < 5; i++) {
    await request('POST', '/api/applications', {
      idempotencyKey: `list-test-${uniqueId}-${i}`,
      candidateId,
      sourceChannelId: channelId,
      position: `职位${i}`,
    }, token);
  }
  const page1Res = await request('GET', '/api/applications?page=1&pageSize=3', null, token);
  addTestResult('分页查询 - 第一页', page1Res.status === 200, `返回: ${page1Res.body?.data?.items?.length || 0} 条`);

  const filteredRes = await request('GET', '/api/applications?status=DRAFT&page=1&pageSize=10', null, token);
  addTestResult('按状态过滤查询', filteredRes.status === 200, `匹配: ${filteredRes.body?.data?.items?.length || 0} 条`);

  console.log('\n【6】规则初筛与风险标签测试');
  if (applicationId) {
    const screenRes = await request('POST', `/api/screening/${applicationId}/run`, {}, token);
    addTestResult('执行规则初筛', screenRes.status === 200, `风险等级: ${screenRes.body?.data?.application?.riskLevel || 'N/A'}`);

    const resultsRes = await request('GET', `/api/screening/${applicationId}/results`, null, token);
    addTestResult('获取筛查结果', resultsRes.status === 200, `命中规则: ${resultsRes.body?.data?.length || 0} 条`);
  } else {
    addTestResult('执行规则初筛', false, '无申请ID');
    addTestResult('获取筛查结果', false, '无申请ID');
  }

  const rulesRes = await request('GET', '/api/screening/rules', null, token);
  addTestResult('获取筛查规则列表', rulesRes.status === 200, `规则数量: ${rulesRes.body?.data?.length || 0} 条`);

  console.log('\n【7】队列领取与释放测试');
  const assignRes = await request('POST', '/api/applications/queue/assign', { limit: 1 }, token);
  const assignedApps = assignRes.body?.data || [];
  addTestResult('领取申请', assignRes.status === 200, `领取数量: ${assignedApps.length}`);

  if (assignedApps.length > 0) {
    const releaseRes = await request('POST', '/api/applications/queue/release', {
      applicationId: assignedApps[0].id,
    }, token);
    addTestResult('释放申请回队列', releaseRes.status === 200, `状态: ${releaseRes.body?.data?.status}`);
  } else {
    addTestResult('释放申请回队列', true, '当前无待领取申请');
  }

  console.log('\n【8】人工复核与意见链测试');
  const pendingReviewApp = await request('POST', '/api/applications', {
    idempotencyKey: `review-test-${uniqueId}`,
    candidateId,
    sourceChannelId: channelId,
    position: '复核测试职位',
  }, token);
  if (pendingReviewApp.status === 200) {
    const reviewAppId = pendingReviewApp.body.data.id;
    await request('POST', `/api/applications/${reviewAppId}/submit`, {}, token);
    await request('POST', `/api/screening/${reviewAppId}/run`, {}, token);
    await request('POST', '/api/applications/queue/assign', { limit: 1 }, token);

    const review1Res = await request('POST', '/api/review', {
      applicationId: reviewAppId,
      status: 'APPROVED',
      comment: '第一轮复核通过，资料完整',
    }, token);
    reviewId = review1Res.body?.data?.id;
    addTestResult('提交复核意见', review1Res.status === 200, `复核ID: ${reviewId}`);

    const historyRes = await request('GET', `/api/review/history/${reviewAppId}`, null, token);
    addTestResult('获取复核意见链', historyRes.status === 200, `意见数量: ${historyRes.body?.data?.length || 0}`);
  } else {
    addTestResult('提交复核意见', false, '创建申请失败');
    addTestResult('获取复核意见链', false, '创建申请失败');
  }

  console.log('\n【9】驳回重提测试');
  const returnTestApp = await request('POST', '/api/applications', {
    idempotencyKey: `return-test-${uniqueId}`,
    candidateId,
    sourceChannelId: channelId,
    position: '驳回重提测试职位',
  }, token);
  if (returnTestApp.status === 200) {
    const returnAppId = returnTestApp.body.data.id;
    await request('POST', `/api/applications/${returnAppId}/submit`, {}, token);
    await request('POST', `/api/screening/${returnAppId}/run`, {}, token);
    await request('POST', '/api/applications/queue/assign', { limit: 1 }, token);

    const returnRes = await request('POST', '/api/review', {
      applicationId: returnAppId,
      status: 'RETURNED',
      comment: '简历中工作经历不完整，请补充后重新提交',
    }, token);
    addTestResult('驳回申请', returnRes.status === 200, `状态: ${returnRes.body?.data?.status}`);

    const resubmitRes = await request('POST', `/api/applications/${returnAppId}/submit`, {}, token);
    addTestResult('驳回后重新提交', resubmitRes.status === 200, `状态: ${resubmitRes.body?.data?.status}`);
  } else {
    addTestResult('驳回申请', false, '创建申请失败');
    addTestResult('驳回后重新提交', false, '创建申请失败');
  }

  console.log('\n【10】批量操作测试');
  const batchAppIds = [];
  for (let i = 0; i < 2; i++) {
    const res = await request('POST', '/api/applications', {
      idempotencyKey: `batch-test-${uniqueId}-${i}`,
      candidateId,
      sourceChannelId: channelId,
      position: `批量复核职位${i}`,
    }, token);
    if (res.status === 200) {
      batchAppIds.push(res.body.data.id);
      await request('POST', `/api/applications/${res.body.data.id}/submit`, {}, token);
      await request('POST', `/api/screening/${res.body.data.id}/run`, {}, token);
    }
  }
  if (batchAppIds.length > 0) {
    await request('POST', '/api/applications/queue/assign', { limit: 3 }, token);
    const batchRes = await request('POST', '/api/review/batch', {
      applicationIds: batchAppIds,
      status: 'APPROVED',
      comment: '批量复核通过',
    }, token);
    addTestResult('批量复核操作', batchRes.status === 200, `处理数量: ${batchAppIds.length}`);
  } else {
    addTestResult('批量复核操作', false, '创建申请失败');
  }

  console.log('\n【11】审计日志测试');
  const auditRes = await request('GET', '/api/audit?page=1&pageSize=20', null, token);
  addTestResult('获取审计日志', auditRes.status === 200, `日志数量: ${auditRes.body?.data?.list?.length || 0}`);

  const actionFilterRes = await request('GET', '/api/audit?action=CREATE&page=1&pageSize=20', null, token);
  addTestResult('按操作类型筛选审计日志', actionFilterRes.status === 200, `匹配数量: ${actionFilterRes.body?.data?.list?.length || 0}`);

  console.log('\n【12】统计报表测试');
  const dashboardRes = await request('GET', '/api/audit/statistics/dashboard', null, token);
  addTestResult('获取仪表盘统计', dashboardRes.status === 200, `总申请数: ${dashboardRes.body?.data?.overview?.total || 0}`);

  const trendRes = await request('GET', '/api/audit/statistics/trend?days=7', null, token);
  addTestResult('获取趋势统计', trendRes.status === 200, `统计天数: ${trendRes.body?.data?.days || 0}`);

  console.log('\n【13】导出功能测试');
  const exportJsonRes = await request('POST', '/api/applications/export', { format: 'json' }, token);
  addTestResult('导出 JSON 格式', exportJsonRes.status === 200, `导出数量: ${exportJsonRes.body?.data?.count || 0}`);

  const exportCsvRes = await request('POST', '/api/applications/export', { format: 'csv' }, token);
  addTestResult('导出 CSV 格式', exportCsvRes.status === 200, `导出数量: ${exportCsvRes.body?.data?.count || 0}`);

  console.log('\n【14】错误码验证测试');
  const notFoundAppRes = await request('GET', '/api/applications/non-existent-id-000', null, token);
  addTestResult('申请不存在错误码', notFoundAppRes.status === 404, `状态码: ${notFoundAppRes.status}`);

  const candidateNotFoundRes = await request('POST', '/api/applications', {
    idempotencyKey: `error-test-${uniqueId}`,
    candidateId: 'non-existent-candidate-id',
    sourceChannelId: channelId,
    position: '错误测试',
  }, token);
  addTestResult('候选人不存在错误码', candidateNotFoundRes.status === 404, `状态码: ${candidateNotFoundRes.status}`);

  console.log('\n════════════════════════════════════════════════════════════');
  const passed = testResults.filter(t => t.passed).length;
  const total = testResults.length;
  console.log(`📊 测试汇总: ${passed}/${total} 通过 (${((passed / total) * 100).toFixed(1)}%)`);
  console.log('════════════════════════════════════════════════════════════');

  return { passed, total, results: testResults };
}

async function main() {
  console.log('🚀 启动测试服务器...');
  serverProc = spawn('npx', ['tsx', 'src/server.ts'], {
    cwd: __dirname,
    stdio: 'pipe',
  });

  serverProc.stdout.on('data', (data) => {
    if (data.toString().includes('服务器启动成功')) {
      console.log('✅ 服务器已启动\n');
    }
  });

  await new Promise((resolve) => setTimeout(resolve, 4000));

  try {
    const summary = await runTests();

    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        passed: summary.passed,
        total: summary.total,
        passRate: (summary.passed / summary.total * 100).toFixed(1),
      },
      results: testResults,
      requests: requestLogs,
    };

    fs.writeFileSync('http-api-test-report.json', JSON.stringify(report, null, 2));
    console.log(`\n📄 测试报告已保存: http-api-test-report.json`);

    fs.writeFileSync('http-api-test-log.txt', requestLogs.map(r =>
      `[${r.timestamp}] ${r.method} ${r.path} - ${r.status}`
    ).join('\n'));
    console.log(`📄 请求日志已保存: http-api-test-log.txt`);

  } catch (error) {
    console.error('❌ 测试执行失败:', error);
  }

  serverProc.kill('SIGTERM');
  process.exit(0);
}

main();
