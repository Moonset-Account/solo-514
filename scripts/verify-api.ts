#!/usr/bin/env node

async function verifyAPI() {
  const baseUrl = 'http://localhost:3000';

  console.log('🧪 开始验证 API 服务...\n');

  // 1. 健康检查
  console.log('1. 验证健康检查接口...');
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthData = await healthRes.json();
    console.log(`   ✅ 健康检查: ${healthData.message}`);
  } catch (e) {
    console.log('   ❌ 服务未启动，请先运行 npm run dev');
    process.exit(1);
  }

  // 2. 登录获取 token
  console.log('\n2. 验证登录接口...');
  let token = '';
  try {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    if (loginData.code === 0) {
      token = loginData.data.token;
      console.log(`   ✅ 登录成功，用户角色: ${loginData.data.user.role}`);
    } else {
      console.log('   ⚠️  登录失败，请先运行 npm run db:seed 初始化数据');
    }
  } catch (e) {
    console.log('   ❌ 登录接口调用失败');
  }

  if (!token) {
    console.log('\n⚠️  跳过需要鉴权的接口验证，请先初始化种子数据');
    console.log('\n运行以下命令完成初始化:');
    console.log('  npm run db:generate  # 生成数据库迁移');
    console.log('  npm run db:migrate   # 执行迁移');
    console.log('  npm run db:seed      # 初始化种子数据');
    process.exit(0);
  }

  // 3. 获取学员列表
  console.log('\n3. 验证学员管理接口...');
  try {
    const studentsRes = await fetch(`${baseUrl}/api/students?page=1&pageSize=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const studentsData = await studentsRes.json();
    console.log(`   ✅ 获取学员列表成功，共 ${studentsData.data?.pagination?.total || 0} 条`);
  } catch (e) {
    console.log('   ❌ 获取学员列表失败');
  }

  // 4. 获取模板列表
  console.log('\n4. 验证模板管理接口...');
  try {
    const templatesRes = await fetch(`${baseUrl}/api/templates?page=1&pageSize=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const templatesData = await templatesRes.json();
    console.log(`   ✅ 获取模板列表成功，共 ${templatesData.data?.pagination?.total || 0} 条`);
  } catch (e) {
    console.log('   ❌ 获取模板列表失败');
  }

  // 5. 获取消息列表
  console.log('\n5. 验证消息管理接口...');
  try {
    const messagesRes = await fetch(`${baseUrl}/api/messages?page=1&pageSize=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const messagesData = await messagesRes.json();
    console.log(`   ✅ 获取消息列表成功，共 ${messagesData.data?.pagination?.total || 0} 条`);
  } catch (e) {
    console.log('   ❌ 获取消息列表失败');
  }

  // 6. 获取审计日志
  console.log('\n6. 验证审计日志接口...');
  try {
    const auditRes = await fetch(`${baseUrl}/api/audit-logs?page=1&pageSize=5`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const auditData = await auditRes.json();
    console.log(`   ✅ 获取审计日志成功，共 ${auditData.data?.pagination?.total || 0} 条`);
  } catch (e) {
    console.log('   ❌ 获取审计日志失败');
  }

  // 7. Swagger 文档
  console.log('\n7. 验证 Swagger 文档...');
  try {
    const swaggerRes = await fetch(`${baseUrl}/openapi.json`);
    const swaggerData = await swaggerRes.json();
    console.log(`   ✅ OpenAPI 文档正常，版本: ${swaggerData.openapi}`);
    console.log(`   ✅ 文档包含 ${Object.keys(swaggerData.paths || {}).length} 个接口路径`);
  } catch (e) {
    console.log('   ❌ OpenAPI 文档访问失败');
  }

  console.log('\n🎉 API 服务验证完成!');
  console.log('\n📚 完整接口文档请访问: http://localhost:3000/docs');
}

verifyAPI().catch(console.error);
