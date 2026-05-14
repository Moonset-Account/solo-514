import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { PatientStatus, Role } from '@prisma/client';

export default async function patientRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, status, keyword, tags } = request.query as any;

    const where: any = { deletedAt: null };

    if (status) {
      where.status = status;
    }

    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { phone: { contains: keyword } },
        { patientNo: { contains: keyword } },
      ];
    }

    if (tags) {
      const tagList = Array.isArray(tags) ? tags : [tags];
      where.tags = { hasEvery: tagList };
    }

    const [patients, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.patient.count({ where }),
    ]);

    return {
      success: true,
      data: {
        patients,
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
    const patient = await prisma.patient.findUnique({
      where: { id: request.params.id, deletedAt: null },
      include: { followUps: true, notifications: { take: 10, orderBy: { createdAt: 'desc' } } },
    });

    if (!patient) {
      throw createError(ErrorCode.PATIENT_NOT_FOUND, '患者不存在');
    }

    return {
      success: true,
      data: { patient },
    };
  });

  fastify.post<{
    Body: {
      patientNo: string;
      name: string;
      phone: string;
      gender?: string;
      birthDate?: string;
      tags?: string[];
      customData?: any;
    };
  }>('/', async (request, reply) => {
    const { patientNo, name, phone, gender, birthDate, tags, customData } = request.body;

    if (!phone) {
      throw createError(ErrorCode.PATIENT_PHONE_REQUIRED, '手机号必填');
    }

    const existing = await prisma.patient.findFirst({
      where: { OR: [{ patientNo }, { phone }], deletedAt: null },
    });

    if (existing) {
      throw createError(ErrorCode.PATIENT_ALREADY_EXISTS, '患者编号或手机号已存在');
    }

    const patient = await prisma.patient.create({
      data: {
        patientNo,
        name,
        phone,
        gender,
        birthDate: birthDate ? new Date(birthDate) : null,
        tags: tags || [],
        customData,
      },
    });

    return {
      success: true,
      data: { patient },
    };
  });

  fastify.put<{
    Params: { id: string };
    Body: {
      name?: string;
      phone?: string;
      gender?: string;
      birthDate?: string;
      status?: PatientStatus;
      tags?: string[];
      customData?: any;
      lastVisitDate?: string;
      nextVisitDate?: string;
    };
  }>('/:id', async (request, reply) => {
    const { name, phone, gender, birthDate, status, tags, customData, lastVisitDate, nextVisitDate } = request.body;

    const existing = await prisma.patient.findUnique({
      where: { id: request.params.id, deletedAt: null },
    });

    if (!existing) {
      throw createError(ErrorCode.PATIENT_NOT_FOUND, '患者不存在');
    }

    const patient = await prisma.patient.update({
      where: { id: request.params.id },
      data: {
        name,
        phone,
        gender,
        birthDate: birthDate ? new Date(birthDate) : undefined,
        status,
        tags,
        customData,
        lastVisitDate: lastVisitDate ? new Date(lastVisitDate) : undefined,
        nextVisitDate: nextVisitDate ? new Date(nextVisitDate) : undefined,
      },
    });

    return {
      success: true,
      data: { patient },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const existing = await prisma.patient.findUnique({
      where: { id: request.params.id, deletedAt: null },
    });

    if (!existing) {
      throw createError(ErrorCode.PATIENT_NOT_FOUND, '患者不存在');
    }

    await prisma.patient.update({
      where: { id: request.params.id },
      data: { deletedAt: new Date(), status: PatientStatus.DELETED },
    });

    return {
      success: true,
      message: '删除成功',
    };
  });

  fastify.post('/batch', async (request, reply) => {
    const { patients } = request.body as { patients: any[] };

    const created = await prisma.$transaction(
      patients.map((p) =>
        prisma.patient.create({
          data: {
            patientNo: p.patientNo,
            name: p.name,
            phone: p.phone,
            gender: p.gender,
            tags: p.tags || [],
          },
        })
      )
    );

    return {
      success: true,
      data: { created: created.length },
    };
  });
}
