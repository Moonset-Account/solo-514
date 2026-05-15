import { v4 as uuidv4 } from "uuid";
import { eq, and, isNull, desc } from "drizzle-orm";
import { db } from "../db";
import { applications, reviewRecords } from "../db/schema";
import { AppError, ErrorCodes } from "../utils/errorCodes";

export const claimApplication = async (
  applicationId: string,
  reviewerId: string,
  reviewerName: string
) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  if (app.status !== "screened" && app.status !== "submitted") {
    throw new AppError(ErrorCodes.PARAM_ERROR, "该申请状态不允许领取");
  }

  if (app.currentReviewerId && app.currentReviewerId !== reviewerId) {
    throw new AppError(ErrorCodes.PARAM_ERROR, "该申请已被其他审核员领取");
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "reviewing", currentReviewerId: reviewerId, updatedAt: now })
    .where(eq(applications.id, applicationId));

  const recordId = uuidv4();
  await db.insert(reviewRecords).values({
    id: recordId,
    applicationId,
    reviewerId,
    reviewerName,
    action: "claim",
    opinion: "审核员领取申请",
    fromStatus: app.status,
    toStatus: "reviewing",
    createdAt: now,
  });

  return { applicationId, status: "reviewing" };
};

export const releaseApplication = async (
  applicationId: string,
  reviewerId: string,
  reviewerName: string
) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  if (app.currentReviewerId !== reviewerId) {
    throw new AppError(ErrorCodes.PARAM_ERROR, "只有领取该申请的审核员才能释放");
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "screened", currentReviewerId: null, updatedAt: now })
    .where(eq(applications.id, applicationId));

  const recordId = uuidv4();
  await db.insert(reviewRecords).values({
    id: recordId,
    applicationId,
    reviewerId,
    reviewerName,
    action: "release",
    opinion: "审核员释放申请",
    fromStatus: "reviewing",
    toStatus: "screened",
    createdAt: now,
  });

  return { applicationId, status: "screened" };
};

export const approveApplication = async (
  applicationId: string,
  reviewerId: string,
  reviewerName: string,
  opinion: string = ""
) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  if (app.currentReviewerId !== reviewerId) {
    throw new AppError(ErrorCodes.PARAM_ERROR, "只有领取该申请的审核员才能审核");
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "approved", currentReviewerId: null, updatedAt: now })
    .where(eq(applications.id, applicationId));

  const recordId = uuidv4();
  await db.insert(reviewRecords).values({
    id: recordId,
    applicationId,
    reviewerId,
    reviewerName,
    action: "approve",
    opinion,
    fromStatus: "reviewing",
    toStatus: "approved",
    createdAt: now,
  });

  return { applicationId, status: "approved" };
};

export const rejectApplication = async (
  applicationId: string,
  reviewerId: string,
  reviewerName: string,
  opinion: string = ""
) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  if (app.currentReviewerId !== reviewerId) {
    throw new AppError(ErrorCodes.PARAM_ERROR, "只有领取该申请的审核员才能审核");
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "rejected", currentReviewerId: null, updatedAt: now })
    .where(eq(applications.id, applicationId));

  const recordId = uuidv4();
  await db.insert(reviewRecords).values({
    id: recordId,
    applicationId,
    reviewerId,
    reviewerName,
    action: "reject",
    opinion,
    fromStatus: "reviewing",
    toStatus: "rejected",
    createdAt: now,
  });

  return { applicationId, status: "rejected" };
};

export const returnApplication = async (
  applicationId: string,
  reviewerId: string,
  reviewerName: string,
  opinion: string = ""
) => {
  const [app] = await db.select().from(applications).where(eq(applications.id, applicationId)).limit(1);

  if (!app) {
    throw new AppError(ErrorCodes.NOT_FOUND, "申请不存在");
  }

  if (app.currentReviewerId !== reviewerId) {
    throw new AppError(ErrorCodes.PARAM_ERROR, "只有领取该申请的审核员才能退回");
  }

  const now = Date.now();
  await db.update(applications)
    .set({ status: "draft", currentReviewerId: null, updatedAt: now })
    .where(eq(applications.id, applicationId));

  const recordId = uuidv4();
  await db.insert(reviewRecords).values({
    id: recordId,
    applicationId,
    reviewerId,
    reviewerName,
    action: "return",
    opinion,
    fromStatus: "reviewing",
    toStatus: "draft",
    createdAt: now,
  });

  return { applicationId, status: "draft" };
};

export const getAvailableQueue = async (limit: number = 50) => {
  return await db.select()
    .from(applications)
    .where(and(eq(applications.status, "screened"), isNull(applications.currentReviewerId)))
    .orderBy(desc(applications.priority), desc(applications.createdAt))
    .limit(limit);
};

export const getMyClaimedApplications = async (reviewerId: string) => {
  return await db.select()
    .from(applications)
    .where(and(eq(applications.status, "reviewing"), eq(applications.currentReviewerId, reviewerId)))
    .orderBy(desc(applications.updatedAt));
};
