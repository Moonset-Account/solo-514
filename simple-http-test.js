const http = require('http');
const { spawn } = require('child_process');

let serverProc = null;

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
        resolve({ status: res.statusCode, body: parsed });
      });
    });

    req.on('error', (e) => {
      resolve({ status: 0, body: e.message });
    });

    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('【1】登录测试');
  const loginRes = await request('POST', '/api/auth/login', {
    email: 'admin@example.com',
    password: 'admin123',
  });
  console.log('登录状态:', loginRes.status);
  console.log('响应:', JSON.stringify(loginRes.body, null, 2));
  
  const token = loginRes.body?.data?.token;
  if (!token) {
    console.error('❌ 登录失败，未获取到 Token');
    return;
  }
  console.log('✅ 登录成功，Token 已获取');

  console.log('\n【2】获取用户信息');
  const meRes = await request('GET', '/api/auth/me', null, token);
  console.log('状态:', meRes.status);
  console.log('用户:', meRes.body?.data);

  console.log('\n【3】创建候选人');
  const candidateRes = await request('POST', '/api/candidates', {
    name: '测试候选人',
    idCard: '110101199909091234',
    phone: '13800138000',
  }, token);
  console.log('状态:', candidateRes.status);
  console.log('响应:', JSON.stringify(candidateRes.body, null, 2));
  const candidateId = candidateRes.body?.data?.id;
  if (candidateId) console.log('✅ 候选人创建成功，ID:', candidateId);

  console.log('\n【4】获取渠道');
  const channelsRes = await request('GET', '/api/channels', null, token);
  console.log('状态:', channelsRes.status);
  const channels = channelsRes.body?.data || [];
  console.log('渠道数量:', channels.length);
  const channelId = channels[0]?.id;
  
  if (candidateId && channelId) {
    console.log('\n【5】创建申请');
    const appRes = await request('POST', '/api/applications', {
      idempotencyKey: `test-key-${Date.now()}`,
      candidateId,
      sourceChannelId: channelId,
      position: '测试工程师',
    }, token);
    console.log('状态:', appRes.status);
    console.log('响应:', JSON.stringify(appRes.body, null, 2));
    const applicationId = appRes.body?.data?.id;
    
    if (applicationId) {
      console.log('\n【6】提交申请');
      const submitRes = await request('POST', `/api/applications/${applicationId}/submit`, {}, token);
      console.log('状态:', submitRes.status);
      console.log('申请状态:', submitRes.body?.data?.status);
      
      console.log('\n【7】执行规则筛查');
      const screenRes = await request('POST', `/api/screening/run/${applicationId}`, {}, token);
      console.log('状态:', screenRes.status);
      console.log('风险等级:', screenRes.body?.data?.riskLevel);
      console.log('风险标签:', screenRes.body?.data?.riskTags);
    }
  }

  console.log('\n【8】导出测试');
  const exportRes = await request('POST', '/api/applications/export', { format: 'json' }, token);
  console.log('状态:', exportRes.status);
  console.log('导出数量:', exportRes.body?.data?.count);

  console.log('\n【9】统计报表');
  const statsRes = await request('GET', '/api/audit/statistics', null, token);
  console.log('状态:', statsRes.status);
  console.log('统计数据:', statsRes.body?.data);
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
    await runTests();
  } catch (error) {
    console.error('❌ 测试执行失败:', error);
  }

  serverProc.kill('SIGTERM');
  process.exit(0);
}

main();
