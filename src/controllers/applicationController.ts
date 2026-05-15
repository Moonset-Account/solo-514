import { Context } from "koa";
import { z } from "zod";
import {
  createApplication,
  submitApplication,
  getApplications,
  getApplicationById,
  addAttachment,
  batchUpdateStatus,
} from "../services/applicationService";

const createApplicationSchema = z.object({
  applicantName: z.string().min(1, "申请人姓名不能为空"),
  subsidyType: z.string().min(1, "补贴类型不能为空"),
  amount: z.number().positive("补贴金额必须大于0"),
  sourceChannel: z.string().min(1, "来源渠道不能为空"),
});

const addAttachmentSchema = z.object({
  fileName: z.string().min(1, "文件名不能为空"),
  fileType: z.string().min(1, "文件类型不能为空"),
  fileSize: z.number().positive("文件大小必须大于0"),
  category: z.string().min(1, "附件分类不能为空"),
});

const batchUpdateSchema = z.object({
  ids: z.array(z.string()).min(1, "至少选择一条记录"),
  status: z.string().min(1, "状态不能为空"),
});

export const createApplicationHandler = async (ctx: Context) => {
  const input = createApplicationSchema.parse(ctx.request.body);
  const result = await createApplication(input);
  ctx.body = { success: true, data: result };
};

export const submitApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const result = await submitApplication(id);
  ctx.body = { success: true, data: result };
};

export const getApplicationsHandler = async (ctx: Context) => {
  const page = parseInt(ctx.query.page as string) || 1;
  const pageSize = parseInt(ctx.query.pageSize as string) || 10;
  const filters = {
    status: ctx.query.status as string,
    subsidyType: ctx.query.subsidyType as string,
    sourceChannel: ctx.query.sourceChannel as string,
  };
  const result = await getApplications(page, pageSize, filters);
  ctx.body = { success: true, data: result };
};

export const getApplicationByIdHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const result = await getApplicationById(id);
  ctx.body = { success: true, data: result };
};

export const addAttachmentHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const input = addAttachmentSchema.parse(ctx.request.body);
  const fileUrl = (ctx.request.body as any).fileUrl || `/uploads/${Date.now()}-${input.fileName}`;
  const result = await addAttachment(
    id,
    input.fileName,
    input.fileType,
    input.fileSize,
    input.category,
    fileUrl
  );
  ctx.body = { success: true, data: result };
};

export const batchUpdateStatusHandler = async (ctx: Context) => {
  const input = batchUpdateSchema.parse(ctx.request.body);
  const result = await batchUpdateStatus(input.ids, input.status);
  ctx.body = { success: true, data: result };
};
