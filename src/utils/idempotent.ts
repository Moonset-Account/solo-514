import crypto from 'crypto';

export function generateIdempotentKey(
  templateId: number,
  studentId: number,
  type: string
): string {
  const data = `${templateId}-${studentId}-${type}`;
  return crypto.createHash('md5').update(data).digest('hex');
}

export function generateMessageId(): string {
  return `MSG_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function generateBatchNo(): string {
  return `BATCH_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}
