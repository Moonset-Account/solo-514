import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

export const prisma = new PrismaClient();

export async function setupTestData() {
  const hashedPassword = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.create({
    data: {
      username: 'testadmin',
      email: 'admin@test.com',
      password: hashedPassword,
      role: 'ADMIN'
    }
  });

  const applicant = await prisma.user.create({
    data: {
      username: 'testapplicant',
      email: 'applicant@test.com',
      password: hashedPassword,
      role: 'APPLICANT'
    }
  });

  const channel = await prisma.channel.create({
    data: {
      name: '默认渠道',
      description: '测试渠道'
    }
  });

  const rules = await Promise.all([
    prisma.rule.create({
      data: {
        name: '字数不足',
        conditionType: 'WORD_COUNT_MIN',
        conditionValue: '1000',
        riskTag: '字数不足',
        riskLevel: 'MEDIUM'
      }
    }),
    prisma.rule.create({
      data: {
        name: '字数过多',
        conditionType: 'WORD_COUNT_MAX',
        conditionValue: '100000',
        riskTag: '字数过多',
        riskLevel: 'MEDIUM'
      }
    })
  ]);

  return { admin, applicant, channel, rules };
}