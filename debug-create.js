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
  console.log('登录...');
  const loginRes = await request('POST', '/api/auth/login', {
    email: 'admin@example.com',
    password: 'admin123',
  });
  console.log('登录响应:', JSON.stringify(loginRes, null, 2));
  const token = loginRes.body?.data?.token;
  console.log('Token:', token);

  console.log('\n创建候选人...');
  const candidateRes = await request('POST', '/api/candidates', {
    name: '张三',
    idCard: '110101199009091234',
    phone: '13800138000',
  }, token);
  console.log('候选人响应:', JSON.stringify(candidateRes, null, 2));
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
