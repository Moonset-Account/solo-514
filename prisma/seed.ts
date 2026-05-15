import { PrismaClient } from '@prisma/client';
import { createHash } from 'crypto';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex');
}

async function main() {
  console.log('开始种子数据初始化...');

  const users = [
    { email: 'admin@example.com', name: '系统管理员', role: 'ADMIN', password: hashPassword('admin123') },
    { email: 'reviewer1@example.com', name: '复核员张三', role: 'REVIEWER', password: hashPassword('review123') },
    { email: 'reviewer2@example.com', name: '复核员李四', role: 'REVIEWER', password: hashPassword('review123') },
    { email: 'submitter@example.com', name: '提交员王五', role: 'SUBMITTER', password: hashPassword('submit123') },
    { email: 'viewer@example.com', name: '查看员赵六', role: 'VIEWER', password: hashPassword('view123') },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: user,
      create: user,
    });
  }

  const channels = [
    { name: '智联招聘', code: 'ZLZP', description: '智联招聘平台渠道' },
    { name: 'BOSS直聘', code: 'BOSS', description: 'BOSS直聘平台渠道' },
    { name: '猎聘网', code: 'LPW', description: '猎聘网渠道' },
    { name: '内部推荐', code: 'NB_TJ', description: '员工内部推荐渠道' },
    { name: '猎头合作', code: 'LTHZ', description: '第三方猎头合作渠道' },
  ];

  for (const channel of channels) {
    await prisma.sourceChannel.upsert({
      where: { code: channel.code },
      update: channel,
      create: channel,
    });
  }

  const rules = [
    {
      name: '年龄验证',
      code: 'AGE_CHECK',
      type: 'IDENTITY',
      description: '检查候选人年龄是否在18-60岁范围内',
      expression: 'age < 18 || age > 60',
      riskLevel: 'HIGH',
      riskScore: 50,
      tags: JSON.stringify(['年龄', '身份验证']),
      priority: 80,
    },
    {
      name: '学历验证-本科及以上',
      code: 'EDU_BACHELOR',
      type: 'EDUCATION',
      description: '验证学历是否为本科及以上',
      expression: '!["本科", "硕士", "博士"].includes(education)',
      riskLevel: 'MEDIUM',
      riskScore: 30,
      tags: JSON.stringify(['学历', '教育背景']),
      priority: 60,
    },
    {
      name: '身份证格式校验',
      code: 'ID_CARD_FORMAT',
      type: 'IDENTITY',
      description: '验证身份证号码格式是否正确',
      expression: '!idCard.match(/^[1-9]\\d{5}(18|19|20)\\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx]$/)',
      riskLevel: 'CRITICAL',
      riskScore: 100,
      tags: JSON.stringify(['身份证', '格式校验']),
      priority: 100,
    },
    {
      name: '黑名单检查-关键字',
      code: 'BLACKLIST_KEYWORD',
      type: 'CRIMINAL',
      description: '检查姓名是否在黑名单关键字中',
      expression: '["张三", "李四", "王五"].includes(name)',
      riskLevel: 'CRITICAL',
      riskScore: 100,
      tags: JSON.stringify(['黑名单', '刑事记录']),
      priority: 100,
    },
    {
      name: '工作经验要求-3年以上',
      code: 'EXP_3YEAR',
      type: 'EMPLOYMENT',
      description: '检查工作经验是否满3年',
      expression: 'experience < 3',
      riskLevel: 'LOW',
      riskScore: 10,
      tags: JSON.stringify(['工作经验', '雇佣背景']),
      priority: 40,
    },
  ];

  for (const rule of rules) {
    await prisma.screeningRule.upsert({
      where: { code: rule.code },
      update: rule,
      create: rule,
    });
  }

  const submitter = await prisma.user.findUnique({ where: { email: 'submitter@example.com' } });
  const channel = await prisma.sourceChannel.findFirst();

  if (submitter && channel) {
    const candidate = await prisma.candidate.upsert({
      where: { idCard: '110101199001011234' },
      update: {},
      create: {
        idCard: '110101199001011234',
        name: '测试候选人',
        phone: '13800138000',
        email: 'candidate@example.com',
        gender: '男',
        education: '本科',
        address: '北京市朝阳区测试街道123号',
      },
    });

    await prisma.application.upsert({
      where: { idempotencyKey: 'seed-app-001' },
      update: {},
      create: {
        idempotencyKey: 'seed-app-001',
        candidateId: candidate.id,
        sourceChannelId: channel.id,
        submitterId: submitter.id,
        status: 'SUBMITTED',
        position: '高级前端工程师',
        projectName: '数字化转型项目',
        clientName: '某大型互联网公司',
      },
    });
  }

  console.log('种子数据初始化完成!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
