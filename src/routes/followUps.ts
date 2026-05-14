import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { FollowUpStatus, Role } from '@prisma/client';

export default async function followUpRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, status, patientId, assignedTo, startDate, endDate } = request.query as any;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (patientId) {
      where.patientId = patientId;
    }

    if (assignedTo) {
      where.assignedTo = assignedTo;
    }

    if (startDate && endDate) {
      where.scheduledAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    const [followUps, total] = await Promise.all([
      prisma.followUp.findMany({
        where,
        include: { patient: true, timeWindow: true },
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.followUp.count({ where }),
    ]);

    return {
      success: true,
      data: {
        followUps,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  });

  fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const followUp = await prisma.followUp.findUnique({
      where: { id: request.params.id },
      include: { patient: true, timeWindow: true, notifications: true },
    });

    if (!followUp) {
      throw createError(ErrorCode.FOLLOWUP_NOT_FOUND, '跟进计划不存在');
    }

    return {
      success: true,
      data: { followUp },
    };
  });

  fastify.post<{
    Body: {
      patientId: string;
      type: string;
      title: string;
      description?: string;
      scheduledAt: string;
      timeWindowId?: string;
      priority?: number;
      assignedTo?: string;
      customData?: any;
    };
  }>('/', async (request, reply) => {
    const { patientId, type, title, description, scheduledAt, timeWindowId, priority, assignedTo, customData } = request.body;

    const patient = await prisma.patient.findUnique({
      where: { id: patientId, deletedAt: null },
    });

    if (!patient) {
      throw createError(ErrorCode.PATIENT_NOT_FOUND, '患者不存在');
    }

    const followUp = await prisma.followUp.create({
      data: {
        patientId,
        type,
        title,
        description,
        scheduledAt: new Date(scheduledAt),
        timeWindowId,
        priority: priority || 0,
        assignedTo,
        customData,
      },
    });

    return {
      success: true,
      data: { followUp },
    };
  });

  fastify.put<{
    Params: { id: string };
    Body: {
      title?: string;
      description?: string;
      status?: FollowUpStatus;
      scheduledAt?: string;
      timeWindowId?: string;
      priority?: number;
      assignedTo?: string;
      customData?: any;
      completedAt?: string;
    };
  }>('/:id', async (request, reply) => {
    const { title, description, status, scheduledAt, timeWindowId, priority, assignedTo, customData, completedAt } = request.body;

    const existing = await prisma.followUp.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.FOLLOWUP_NOT_FOUND, '跟进计划不存在');
    }

    const followUp = await prisma.followUp.update({
      where: { id: request.params.id },
      data: {
        title,
        description,
        status,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
        timeWindowId,
        priority,
        assignedTo,
        customData,
        completedAt: completedAt ? new Date(completedAt) : undefined,
      },
    });

    return {
      success: true,
      data: { followUp },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const existing = await prisma.followUp.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.FOLLOWUP_NOT_FOUND, '跟进计划不存在');
    }

    await prisma.followUp.delete({
      where: { id: request.params.id },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });

  fastify.post<{
    Body: {
      followUpIds: string[];
      status: FollowUpStatus;
    };
  }>('/batch/status', async (request, reply) => {
    const { followUpIds, status } = request.body;

    await prisma.followUp.updateMany({
      where: { id: { in: followUpIds } },
      data: { status },
    });

    return {
      success: true,
      message: '批量更新成功',
    };
  });
}
