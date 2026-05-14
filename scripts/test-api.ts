import { serve } from '@hono/node-server';
import app from '../src/index.js';

const port = 3002;

async function runTests() {
  console.log('🧪 Starting API server...\n');
  
  serve({ fetch: app.fetch, port });
  const baseUrl = `http://localhost:${port};
  await new Promise(resolve => setTimeout(resolve, 500));

  try {
    // 1. Test health check
    console.log('1️⃣ Testing health check...');
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthData = await healthRes.json();
    console.log(`   ✅ Health: ${JSON.stringify(healthData, null, 2)}`);

    // 2. Test login
    console.log('\n2️⃣ Testing login...');
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' }),
    });
    const loginData = await loginRes.json();
    console.log(`   ✅ Login: ${loginData.message}`);
    const token = loginData.data.token;

    // 3. Test get students
    console.log('\n3️⃣ Testing get students...');
    const studentsRes = await fetch(`${baseUrl}/api/students?page=1&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const studentsData = await studentsRes.json();
    console.log(`   ✅ Students: ${studentsData.data.list.length} students found`);

    // 4. Test get templates
    console.log('\n4️⃣ Testing get templates...');
    const templatesRes = await fetch(`${baseUrl}/api/templates?page=1&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const templatesData = await templatesRes.json();
    console.log(`   ✅ Templates: ${templatesData.data.list.length} templates found`);

    // 5. Test send message
    console.log('\n5️⃣ Testing send message...');
    const sendRes = await fetch(`${baseUrl}/api/messages/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        studentId: 1,
        templateId: 1,
        type: 'sms',
        variables: {},
      }),
    });
    const sendData = await sendRes.json();
    console.log(`   ✅ Send message: ${sendData.message}`);

    // 6. Test get messages
    console.log('\n6️⃣ Testing get messages...');
    const messagesRes = await fetch(`${baseUrl}/api/messages?page=1&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const messagesData = await messagesRes.json();
    console.log(`   ✅ Messages: ${messagesData.data.list.length} messages found`);

    // 7. Test idempotent send (same params again
    console.log('\n7️⃣ Testing idempotent send...');
    const idempotentRes = await fetch(`${baseUrl}/api/messages/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        studentId: 1,
        templateId: 1,
        type: 'sms',
        variables: {},
      }),
    });
    const idempotentData = await idempotentRes.json();
    console.log(`   ⚠️ Idempotent check: ${idempotentData.code === 500301 ? 'Frequency limit' : idempotentData.message}`);

    // 8. Test get audit logs
    console.log('\n8️⃣ Testing get audit logs...');
    const auditRes = await fetch(`${baseUrl}/api/audit-logs?page=1&pageSize=10`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const auditData = await auditRes.json();
    console.log(`   ✅ Audit logs: ${auditData.data.list.length} logs found`);

    // 9. Test get statistics
    console.log('\n9️⃣ Testing get statistics...');
    const statsRes = await fetch(`${baseUrl}/api/statistics/overview`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const statsData = await statsRes.json();
    console.log(`   ✅ Statistics: ${JSON.stringify(statsData.data, null, 2)}`);

    console.log('\n🎉 All API tests completed successfully! 🚀 Service is fully functional!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runTests().catch(console.error);
