import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { Role } from '@prisma/client';

export default async function silentRuleRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, patientId, phone, active } = request.query as any;

    const where: any = {};

    if (patientId) {
      where.patientId = patientId;
    }

    if (phone) {
      where.phone = phone;
    }

    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const [rules, total] = await Promise.all([
      prisma.silentRule.findMany({
        where,
        include: { patient: true },
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.silentRule.count({ where }),
    ]);

    return {
      success: true,
      data: {
        rules,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  });

  fastify.post<{
    Body: {
      name: string;
      description?: string;
      patientId?: string;
      phone?: string;
      startTime: string;
      endTime: string;
      timezone?: string;
      reason?: string;
      isActive?: boolean;
    };
  }>('/', async (request, reply) => {
    const { name, description, patientId, phone, startTime, endTime, timezone, reason, isActive } = request.body;

    const rule = await prisma.silentRule.create({
      data: {
        name,
        description,
        patientId,
        phone,
        startTime,
        endTime,
        timezone: timezone || 'Asia/Shanghai',
        reason,
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    return {
      success: true,
      data: { rule },
    };
  });

  fastify.put<{
    Params: { id: string };
    Body: {
      name?: string;
      description?: string;
      patientId?: string;
      phone?: string;
      startTime?: string;
      endTime?: string;
      timezone?: string;
      reason?: string;
      isActive?: boolean;
    };
  }>('/:id', async (request, reply) => {
    const { name, description, patientId, phone, startTime, endTime, timezone, reason, isActive } = request.body;

    const existing = await prisma.silentRule.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.SILENT_RULE_NOT_FOUND, '静默规则不存在');
    }

    const rule = await prisma.silentRule.update({
      where: { id: request.params.id },
      data: {
        name,
        description,
        patientId,
        phone,
        startTime,
        endTime,
        timezone,
        reason,
        isActive,
      },
    });

    return {
      success: true,
      data: { rule },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const existing = await prisma.silentRule.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.SILENT_RULE_NOT_FOUND, '静默规则不存在');
    }

    await prisma.silentRule.delete({
      where: { id: request.params.id },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });
}
