import { v4 as uuidv4 } from "uuid";
import { eq, like, and, inArray, desc } from "drizzle-orm";
import { db } from "../db";
import { applications, attachments, reviewRecords } from "../db/schema";
import { AppError, ErrorCodes } from "../utils/errorCodes";

export interface CreateApplicationInput {
  applicantName: string;
  subsidyType: string;
  amount: number;
  sourceChannel: string;
  applicantId?: string;
}

export const createApplication = async (input: CreateApplicationInput) => {
  const id = uuidv4();
  const applicationNo = `SUB${Date.now()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
  const now = Date.now();

  await db.insert(applications).values({
    id,
    applicationNo,
    applicantId: input.applicantId || null,
    applicantName: input.applicantName,
    subsidyType: input.subsidyType,
    amount: input.amount,
    status: "draft",
    sourceChannel: input.sourceChannel,
    priority: 0,
    riskLevel: "low",
    createdAt: now,
    updatedAt: now,
  });

  return { id, applicationNo };
};

export const submitApplication = async (id: string) => {
  const now = Date.now();
  await db.update(applications)
    .set({ status: "submitted", submittedAt: now, updatedAt: now })
    .where(eq(applications.id, id));
  return { id, status: "submitted" };
};

export const getApplications = async (
  page: number = 1,
  pageSize: number = 10,
  filters?: {
    status?: string;
    subsidyType?: string;
    sourceChannel?: string;
    applicantName?: string;
  }
) => {
  const offset = (page - 1) * pageSize;
  const conditions: any[] = [];

  if (filters?.status) {
    conditions.push(eq(applications.status, filters.status as any));
  }
  if (filters?.subsidyType) {
    conditions.push(eq(applications.subsidyType, filters.subsidyType));
  }
  if (filters?.sourceChannel) {
    conditions.push(eq(applications.sourceChannel, filters.sourceChannel));
  }
  if (filters?.applicantName) {
    conditions.push(like(applications.applicantName, `%${filters.applicantName}%`));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult, data] = await Promise.all([
    db.select({ total: applications.id }).from(applications).where(where),
    db.select().from(applications).where(where).orderBy(desc(applications.createdAt)).limit(pageSize).offset(offset),
  ]);

  const total = countResult.length;

  return {
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
};

export const getApplicationById = async (id: string) => {
  const [application, atts, reviews] = await Promise.all([
    db.select().from(applications).where(eq(applications.id, id)).limit(1),
    db.select().from(attachments).where(eq(attachments.applicationId, id)),
    db.select().from(reviewRecords).where(eq(reviewRecords.applicationId, id)).orderBy(desc(reviewRecords.createdAt)),
  ]);

  if (application.length === 0) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  return {
    ...application[0],
    attachments: atts,
    reviewRecords: reviews,
  };
};

export const addAttachment = async (
  applicationId: string,
  fileName: string,
  fileType: string,
  fileSize: number,
  category: string,
  fileUrl: string,
  uploadedBy?: string
) => {
  const id = uuidv4();
  const now = Date.now();

  await db.insert(attachments).values({
    id,
    applicationId,
    fileName,
    fileType,
    fileSize,
    fileUrl,
    category,
    uploadedBy: uploadedBy || null,
    createdAt: now,
  });

  return { id };
};

export const batchUpdateStatus = async (ids: string[], status: string) => {
  const now = Date.now();
  await db.update(applications)
    .set({ status: status as any, updatedAt: now })
    .where(inArray(applications.id, ids));
  return { updatedCount: ids.length };
};
