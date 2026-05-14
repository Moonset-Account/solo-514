import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { Role } from '@prisma/client';

export default async function timeWindowRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { active } = request.query as any;

    const where: any = {};
    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const timeWindows = await prisma.timeWindow.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: { timeWindows },
    };
  });

  fastify.post<{
    Body: {
      name: string;
      description?: string;
      dayOfWeek: number[];
      startTime: string;
      endTime: string;
      timezone?: string;
      isActive?: boolean;
    };
  }>('/', async (request, reply) => {
    const { name, description, dayOfWeek, startTime, endTime, timezone, isActive } = request.body;

    const timeWindow = await prisma.timeWindow.create({
      data: {
        name,
        description,
        dayOfWeek,
        startTime,
        endTime,
        timezone: timezone || 'Asia/Shanghai',
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    return {
      success: true,
      data: { timeWindow },
    };
  });

  fastify.put<{
    Params: { id: string };
    Body: {
      name?: string;
      description?: string;
      dayOfWeek?: number[];
      startTime?: string;
      endTime?: string;
      timezone?: string;
      isActive?: boolean;
    };
  }>('/:id', async (request, reply) => {
    const { name, description, dayOfWeek, startTime, endTime, timezone, isActive } = request.body;

    const timeWindow = await prisma.timeWindow.update({
      where: { id: request.params.id },
      data: {
        name,
        description,
        dayOfWeek,
        startTime,
        endTime,
        timezone,
        isActive,
      },
    });

    return {
      success: true,
      data: { timeWindow },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    await prisma.timeWindow.delete({
      where: { id: request.params.id },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });
}
