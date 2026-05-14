import { db } from './index';
import { users, students, templates, timeWindows, frequencyPolicies, silentRules, type NewUser, type NewStudent, type NewTemplate } from '../db/schema';

async function seed() {
  console.log('🌱 Seeding database...');

  await db.insert(users).values([
    { username: 'admin', password: 'admin123', role: 'admin' } as NewUser,
    { username: 'manager', password: 'manager123', role: 'manager' } as NewUser,
    { username: 'operator', password: 'operator123', role: 'operator' } as NewUser,
  ]);
  console.log('✅ Users created');

  await db.insert(students).values([
    {
      studentNo: 'S001',
      name: '张三',
      phone: '13800138001',
      email: 'zhangsan@example.com',
      courseName: '英语提高班',
      expiryDate: '2025-02-01T00:00:00.000Z',
      remainingDays: 15,
      amount: 2999,
      status: 'active',
      createdBy: 1,
    } as NewStudent,
    {
      studentNo: 'S002',
      name: '李四',
      phone: '13800138002',
      email: 'lisi@example.com',
      courseName: '数学冲刺班',
      expiryDate: '2025-03-15T00:00:00.000Z',
      remainingDays: 60,
      amount: 3999,
      status: 'active',
      createdBy: 1,
    } as NewStudent,
    {
      studentNo: 'S003',
      name: '王五',
      phone: '13800138003',
      courseName: '编程基础班',
      expiryDate: '2024-12-01T00:00:00.000Z',
      remainingDays: -10,
      amount: 1999,
      status: 'expired',
      createdBy: 1,
    } as NewStudent,
  ]);
  console.log('✅ Students created');

  await db.insert(templates).values([
    {
      name: '续费提醒短信',
      version: 'v1.0',
      subject: '课程续费提醒',
      content: '尊敬的{{name}}学员您好，您的{{courseName}}将于{{expiryDate}}到期，请及时续费。续费金额：{{amount}}元。',
      type: 'sms',
      status: 'active',
      createdBy: 1,
    } as NewTemplate,
    {
      name: '续费提醒邮件',
      version: 'v1.0',
      subject: '【重要】您的课程即将到期，请及时续费',
      content: '<p>尊敬的{{name}}学员您好，您的{{courseName}}将于{{expiryDate}}到期，请及时续费。</p><p>续费金额：{{amount}}元。</p>',
      type: 'email',
      status: 'active',
      createdBy: 1,
    } as NewTemplate,
  ]);
  console.log('✅ Templates created');

  await db.insert(timeWindows).values([
    { name: '上午时段', startHour: 9, endHour: 12, days: '1-5' },
    { name: '下午时段', startHour: 14, endHour: 18, days: '1-5' },
    { name: '周末时段', startHour: 10, endHour: 17, days: '6-0' },
  ]);
  console.log('✅ Time windows created');

  await db.insert(frequencyPolicies).values([
    { name: '短信频控', type: 'sms', maxPerDay: 1, maxPerWeek: 3, maxPerMonth: 10, isActive: true },
    { name: '邮件频控', type: 'email', maxPerDay: 2, maxPerWeek: 5, maxPerMonth: 15, isActive: true },
    { name: '微信频控', type: 'wechat', maxPerDay: 1, maxPerWeek: 2, maxPerMonth: 8, isActive: true },
  ]);
  console.log('✅ Frequency policies created');

  console.log('🎉 Seeding complete!');
  console.log('');
  console.log('🔑 Test accounts:');
  console.log('   - admin / admin123 (管理员)');
  console.log('   - manager / manager123 (经理)');
  console.log('   - operator / operator123 (操作员)');
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err);
  process.exit(1);
});
