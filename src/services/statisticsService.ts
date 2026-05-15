import { eq, desc, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import { applications } from "../db/schema";

export const getStatistics = async () => {
  const pendingStatuses: any[] = ["draft", "submitted", "screening", "screened"];
  const [totalResult, approvedResult, rejectedResult, reviewingResult] = await Promise.all([
    db.select({ total: applications.id }).from(applications),
    db.select({ count: applications.id }).from(applications).where(eq(applications.status, "approved" as any)),
    db.select({ count: applications.id }).from(applications).where(eq(applications.status, "rejected" as any)),
    db.select({ count: applications.id }).from(applications).where(eq(applications.status, "reviewing" as any)),
  ]);

  const [pendingResult, amountResult] = await Promise.all([
    db.select({ count: applications.id }).from(applications).where(inArray(applications.status, pendingStatuses)),
    db.select({ total: sql`SUM(${applications.amount})` }).from(applications).where(eq(applications.status, "approved" as any)),
  ]);

  const total = totalResult.length;
  const approved = approvedResult.length;
  const approvalRate = total > 0
    ? ((approved / total) * 100).toFixed(2) + "%"
    : "0%";

  return {
    totalApplications: total,
    approvedCount: approved,
    rejectedCount: rejectedResult.length,
    reviewingCount: reviewingResult.length,
    pendingCount: pendingResult.length,
    approvalRate,
    totalApprovedAmount: (amountResult[0] as any)?.total || 0,
  };
};

export const exportApplications = async (filters?: {
  status?: string;
}) => {
  const where = filters?.status ? eq(applications.status, filters.status as any) : undefined;

  const data = await db.select({
    id: applications.id,
    applicationNo: applications.applicationNo,
    applicantName: applications.applicantName,
    subsidyType: applications.subsidyType,
    amount: applications.amount,
    status: applications.status,
    sourceChannel: applications.sourceChannel,
    riskLevel: applications.riskLevel,
    priority: applications.priority,
    submittedAt: applications.submittedAt,
    createdAt: applications.createdAt,
    updatedAt: applications.updatedAt,
  })
    .from(applications)
    .where(where)
    .orderBy(desc(applications.createdAt));

  const headers = [
    "申请ID",
    "申请编号",
    "申请人",
    "补贴类型",
    "补贴金额",
    "状态",
    "来源渠道",
    "风险等级",
    "优先级",
    "提交时间",
    "创建时间",
    "更新时间",
  ];

  const formatTimestamp = (ts: number | null) => {
    if (!ts) return "";
    return new Date(ts).toISOString();
  };

  const rows = data.map((item: any) => [
    item.id,
    item.applicationNo,
    item.applicantName,
    item.subsidyType,
    item.amount,
    item.status,
    item.sourceChannel,
    item.riskLevel,
    item.priority,
    formatTimestamp(item.submittedAt),
    formatTimestamp(item.createdAt),
    formatTimestamp(item.updatedAt),
  ]);

  const csv = [headers.join(","), ...rows.map((row: any[]) => row.map((cell: any) => `"${cell}"`).join(","))].join("\n");

  return {
    format: "csv",
    headers,
    rows,
    csv,
  };
};
