import { Context } from "koa";
import { getStatistics, exportApplications } from "../services/statisticsService";
import { getAuditLogs } from "../services/auditService";

export const getStatisticsHandler = async (ctx: Context) => {
  const result = await getStatistics();
  ctx.body = { success: true, data: result };
};

export const getAuditLogsHandler = async (ctx: Context) => {
  const page = parseInt(ctx.query.page as string) || 1;
  const pageSize = parseInt(ctx.query.pageSize as string) || 50;
  const filters = {
    userId: ctx.query.userId as string,
    action: ctx.query.action as string,
    resourceType: ctx.query.resourceType as string,
  };
  const result = await getAuditLogs(page, pageSize, filters);
  ctx.body = { success: true, data: result };
};

export const exportApplicationsHandler = async (ctx: Context) => {
  const filters = {
    status: ctx.query.status as string,
  };
  const result = await exportApplications(filters);
  ctx.set("Content-Type", "text/csv; charset=utf-8");
  ctx.set("Content-Disposition", `attachment; filename="applications_${Date.now()}.csv`);
  ctx.body = "\uFEFF" + result.csv;
};
