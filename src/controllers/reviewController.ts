import { Context } from "koa";
import { z } from "zod";
import {
  claimApplication,
  releaseApplication,
  approveApplication,
  rejectApplication,
  returnApplication,
} from "../services/reviewService";

const reviewOpinionSchema = z.object({
  opinion: z.string().optional(),
});

export const claimApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const user = ctx.state.user!;
  const result = await claimApplication(id, user.id, user.name);
  ctx.body = { success: true, data: result };
};

export const releaseApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const user = ctx.state.user!;
  const result = await releaseApplication(id, user.id, user.name);
  ctx.body = { success: true, data: result };
};

export const approveApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const user = ctx.state.user!;
  const input = reviewOpinionSchema.parse(ctx.request.body);
  const result = await approveApplication(id, user.id, user.name, input.opinion);
  ctx.body = { success: true, data: result };
};

export const rejectApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const user = ctx.state.user!;
  const input = reviewOpinionSchema.parse(ctx.request.body);
  const result = await rejectApplication(id, user.id, user.name, input.opinion);
  ctx.body = { success: true, data: result };
};

export const returnApplicationHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const user = ctx.state.user!;
  const input = reviewOpinionSchema.parse(ctx.request.body);
  const result = await returnApplication(id, user.id, user.name, input.opinion);
  ctx.body = { success: true, data: result };
};
