import prisma from './prisma';

export interface FrequencyCheckResult {
  allowed: boolean;
  reason?: string;
}

export async function checkFrequency(
  subjectId: string,
  channel: string
): Promise<FrequencyCheckResult> {
  const frequencyRules = await prisma.frequencyControl.findMany({
    where: {
      isActive: true,
      OR: [{ channel: null }, { channel }],
    },
  });

  if (frequencyRules.length === 0) {
    return { allowed: true };
  }

  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

  const notifications = await prisma.notification.findMany({
    where: {
      subjectId,
      channel,
      status: { in: ['SENT', 'DELIVERED', 'READ'] },
      createdAt: { gte: oneDayAgo },
    },
    orderBy: { createdAt: 'desc' },
  });

  for (const rule of frequencyRules) {
    const countDay = notifications.filter(n => n.createdAt > oneDayAgo).length;
    const countHour = notifications.filter(n => n.createdAt > oneHourAgo).length;

    if (rule.maxPerDay && countDay >= rule.maxPerDay) {
      return {
        allowed: false,
        reason: `24小时内发送次数已达上限(${rule.maxPerDay}次)`,
      };
    }

    if (rule.maxPerHour && countHour >= rule.maxPerHour) {
      return {
        allowed: false,
        reason: `1小时内发送次数已达上限(${rule.maxPerHour}次)`,
      };
    }

    if (rule.minIntervalMinutes && notifications.length > 0) {
      const lastSent = notifications[0].createdAt;
      const minutesSinceLast = (now.getTime() - lastSent.getTime()) / (1000 * 60);
      if (minutesSinceLast < rule.minIntervalMinutes) {
        return {
          allowed: false,
          reason: `发送间隔不足(需间隔${rule.minIntervalMinutes}分钟)`,
        };
      }
    }
  }

  return { allowed: true };
}
