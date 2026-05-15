import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

beforeAll(async () => {
  await prisma.$connect();
  
  const hashedPassword = await bcrypt.hash('password123', 10);
  
  await prisma.user.upsert({
    where: { username: 'testadmin' },
    update: {},
    create: {
      username: 'testadmin',
      email: 'admin@test.com',
      password: hashedPassword,
      role: 'ADMIN'
    }
  });

  try {
    await prisma.rule.deleteMany({});
    await prisma.rule.createMany({
      data: [
        {
          name: '字数不足规则',
          conditionType: 'WORD_COUNT_MIN',
          conditionValue: '1000',
          riskTag: '字数不足',
          riskLevel: 'MEDIUM'
        },
        {
          name: '字数过多规则',
          conditionType: 'WORD_COUNT_MAX',
          conditionValue: '100000',
          riskTag: '字数过多',
          riskLevel: 'MEDIUM'
        }
      ]
    });
  } catch (e) {
    // 忽略已存在的错误
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});
