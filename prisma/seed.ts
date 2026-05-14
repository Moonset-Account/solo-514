import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('开始种子数据...');

  const hashedPassword = await bcrypt.hash('admin123', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      password: hashedPassword,
      role: 'ADMIN',
    },
  });

  const operator = await prisma.user.upsert({
    where: { username: 'operator' },
    update: {},
    create: {
      username: 'operator',
      password: hashedPassword,
      role: 'OPERATOR',
    },
  });

  console.log('创建用户:', { admin: admin.id, operator: operator.id });

  const subjects = await Promise.all([
    prisma.subject.upsert({
      where: { id: 'subject-001' },
      update: {},
      create: {
        id: 'subject-001',
        name: '张三',
        phone: '13800138001',
        email: 'zhangsan@example.com',
        idCard: '110101199001011234',
        reportNumber: 'RPT202401001',
        reportDate: new Date('2024-01-15'),
        reportStatus: 'GENERATED',
        hospital: '北京协和医院',
        department: '体检中心',
        tags: JSON.stringify(['VIP', '年度体检']),
      },
    }),
    prisma.subject.upsert({
      where: { id: 'subject-002' },
      update: {},
      create: {
        id: 'subject-002',
        name: '李四',
        phone: '13800138002',
        email: 'lisi@example.com',
        reportNumber: 'RPT202401002',
        reportDate: new Date('2024-01-16'),
        reportStatus: 'PENDING',
        hospital: '北京协和医院',
        department: '体检中心',
        tags: JSON.stringify(['普通']),
      },
    }),
  ]);

  console.log('创建对象主档:', subjects.length);

  const templates = await Promise.all([
    prisma.notificationTemplate.upsert({
      where: { id: 'template-sms-v1' },
      update: {},
      create: {
        id: 'template-sms-v1',
        name: '体检报告提醒-短信',
        version: '1.0.0',
        channel: 'SMS',
        content: '【体检中心】尊敬的{{name}}，您的体检报告已生成，报告编号：{{reportNumber}}。请于{{deadlineDate}}前前往{{hospital}}领取。如有疑问请致电：400-888-8888。',
        variables: JSON.stringify({
          name: { type: 'string', required: true, description: '用户姓名' },
          reportNumber: { type: 'string', required: true, description: '报告编号' },
          deadlineDate: { type: 'string', required: true, description: '领取截止日期' },
          hospital: { type: 'string', required: true, description: '医院名称' },
        }),
        isDefault: true,
        status: 'ACTIVE',
        createdBy: admin.id,
      },
    }),
    prisma.notificationTemplate.upsert({
      where: { id: 'template-email-v1' },
      update: {},
      create: {
        id: 'template-email-v1',
        name: '体检报告提醒-邮件',
        version: '1.0.0',
        channel: 'EMAIL',
        subject: '您的体检报告已生成 - {{hospital}}',
        content: '<html><body><h2>尊敬的{{name}}：</h2><p>您的体检报告已生成。</p><p><strong>报告编号：</strong>{{reportNumber}}</p><p><strong>体检日期：</strong>{{reportDate}}</p><p>请及时前往医院领取。</p><p>感谢您的配合！</p><p>{{hospital}}</p></body></html>',
        variables: JSON.stringify({
          name: { type: 'string', required: true, description: '用户姓名' },
          reportNumber: { type: 'string', required: true, description: '报告编号' },
          reportDate: { type: 'string', required: true, description: '体检日期' },
          hospital: { type: 'string', required: true, description: '医院名称' },
        }),
        isDefault: true,
        status: 'ACTIVE',
        createdBy: admin.id,
      },
    }),
  ]);

  console.log('创建通知模板:', templates.length);

  const followPlans = await Promise.all([
    prisma.followPlan.upsert({
      where: { id: 'plan-001' },
      update: {},
      create: {
        id: 'plan-001',
        subjectId: 'subject-001',
        name: '张三-报告签收提醒计划',
        description: '报告生成后7天内的提醒计划',
        status: 'ACTIVE',
        timeWindowStart: new Date('2024-01-15'),
        timeWindowEnd: new Date('2024-01-22'),
        priority: 1,
        tags: JSON.stringify(['高优', 'VIP']),
      },
    }),
  ]);

  console.log('创建跟进计划:', followPlans.length);

  await prisma.frequencyControl.upsert({
    where: { id: 'freq-default' },
    update: {},
    create: {
      id: 'freq-default',
      name: '默认频控规则',
      maxPerDay: 3,
      maxPerHour: 1,
      minIntervalMinutes: 30,
      isActive: true,
    },
  });

  console.log('创建频控规则完成');

  await prisma.silenceRule.upsert({
    where: { id: 'silence-night' },
    update: {},
    create: {
      id: 'silence-night',
      name: '夜间静默',
      description: '每日22:00-08:00不发送通知',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2099-12-31'),
      startTime: '22:00',
      endTime: '23:59',
      daysOfWeek: JSON.stringify([0, 1, 2, 3, 4, 5, 6]),
      isActive: true,
      reason: '夜间休息时间',
    },
  });

  await prisma.silenceRule.upsert({
    where: { id: 'silence-weekend' },
    update: {},
    create: {
      id: 'silence-weekend',
      name: '周末静默',
      description: '周末不发送通知',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2099-12-31'),
      daysOfWeek: JSON.stringify([0, 6]),
      isActive: false,
      reason: '周末休息',
    },
  });

  console.log('创建静默规则完成');

  console.log('种子数据完成！');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
