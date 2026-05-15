import { Context } from "koa";
import { executeScreening, getScreeningRules, getPriorityQueue } from "../services/screeningService";

export const executeScreeningHandler = async (ctx: Context) => {
  const { id } = ctx.params;
  const result = await executeScreening(id);
  ctx.body = { success: true, data: result };
};

export const getScreeningRulesHandler = async (ctx: Context) => {
  const result = await getScreeningRules();
  ctx.body = { success: true, data: result };
};

export const getPriorityQueueHandler = async (ctx: Context) => {
  const limit = parseInt(ctx.query.limit as string) || 20;
  const result = await getPriorityQueue(limit);
  ctx.body = { success: true, data: result };
};
