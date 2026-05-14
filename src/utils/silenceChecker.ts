import prisma from './prisma';

export interface SilenceCheckResult {
  isSilenced: boolean;
  ruleId?: string;
  reason?: string;
}

function getDaysOfWeekArray(daysOfWeekStr: string | null): number[] {
  if (!daysOfWeekStr) return [];
  try {
    const parsed = JSON.parse(daysOfWeekStr);
    if (Array.isArray(parsed)) {
      return parsed.map(d => Number(d)).filter(d => !isNaN(d));
    }
  } catch (e) {
    return [];
  }
  return [];
}

export async function checkSilence(
  subjectId: string,
  channel: string,
  checkTime: Date = new Date()
): Promise<SilenceCheckResult> {
  const silenceRules = await prisma.silenceRule.findMany({
    where: {
      isActive: true,
      AND: [
        { startDate: { lte: checkTime } },
        { endDate: { gte: checkTime } },
      ],
      OR: [
        { subjectId: null },
        { subjectId },
      ],
    },
  });

  const dayOfWeek = checkTime.getDay();
  const timeStr = checkTime.toTimeString().substring(0, 5);

  for (const rule of silenceRules) {
    if (rule.channel && rule.channel !== channel) {
      continue;
    }

    const daysOfWeekArray = getDaysOfWeekArray(rule.daysOfWeek);
    if (daysOfWeekArray.length > 0 && !daysOfWeekArray.includes(dayOfWeek)) {
      continue;
    }

    if (rule.startTime && rule.endTime) {
      if (timeStr < rule.startTime || timeStr > rule.endTime) {
        continue;
      }
    }

    return {
      isSilenced: true,
      ruleId: rule.id,
      reason: rule.reason || `命中静默规则: ${rule.name}`,
    };
  }

  return { isSilenced: false };
}
