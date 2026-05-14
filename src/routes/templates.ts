import { FastifyInstance } from 'fastify';
import prisma from '../lib/prisma';
import { createError, ErrorCode } from '../utils/errors';
import { templateRenderer, RenderContext } from '../utils/template';
import { TemplateStatus, NotificationChannel, Role } from '@prisma/client';

export default async function templateRoutes(fastify: FastifyInstance) {
  fastify.get('/', async (request, reply) => {
    const { page = 1, limit = 20, status, type, channel } = request.query as any;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (type) {
      where.type = type;
    }

    if (channel) {
      where.channel = channel;
    }

    const [templates, total] = await Promise.all([
      prisma.notificationTemplate.findMany({
        where,
        skip: (page - 1) * limit,
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notificationTemplate.count({ where }),
    ]);

    return {
      success: true,
      data: {
        templates,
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
    const template = await prisma.notificationTemplate.findUnique({
      where: { id: request.params.id },
    });

    if (!template) {
      throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
    }

    return {
      success: true,
      data: { template },
    };
  });

  fastify.post<{
    Body: {
      name: string;
      version: string;
      type: string;
      channel: NotificationChannel;
      content: string;
      variables?: any;
      status?: TemplateStatus;
      isDefault?: boolean;
    };
  }>('/', async (request, reply) => {
    const { name, version, type, channel, content, variables, status, isDefault } = request.body;

    const existing = await prisma.notificationTemplate.findUnique({
      where: { name_version: { name, version } },
    });

    if (existing) {
      throw createError(ErrorCode.TEMPLATE_VERSION_EXISTS, '模板版本已存在');
    }

    if (isDefault) {
      await prisma.notificationTemplate.updateMany({
        where: { type, channel, isDefault: true },
        data: { isDefault: false },
      });
    }

    const extractedVars = templateRenderer.extractVariables(content);

    const template = await prisma.notificationTemplate.create({
      data: {
        name,
        version,
        type,
        channel,
        content,
        variables: variables || extractedVars,
        status: status || TemplateStatus.DRAFT,
        isDefault: isDefault || false,
        createdBy: request.user.id,
      },
    });

    return {
      success: true,
      data: { template },
    };
  });

  fastify.put<{
    Params: { id: string };
    Body: {
      name?: string;
      version?: string;
      type?: string;
      channel?: NotificationChannel;
      content?: string;
      variables?: any;
      status?: TemplateStatus;
      isDefault?: boolean;
    };
  }>('/:id', async (request, reply) => {
    const { name, version, type, channel, content, variables, status, isDefault } = request.body;

    const existing = await prisma.notificationTemplate.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
    }

    if (isDefault) {
      await prisma.notificationTemplate.updateMany({
        where: {
          type: type || existing.type,
          channel: channel || existing.channel,
          isDefault: true,
          id: { not: request.params.id },
        },
        data: { isDefault: false },
      });
    }

    let newVariables = variables;
    if (content) {
      newVariables = templateRenderer.extractVariables(content);
    }

    const template = await prisma.notificationTemplate.update({
      where: { id: request.params.id },
      data: {
        name,
        version,
        type,
        channel,
        content,
        variables: newVariables,
        status,
        isDefault,
      },
    });

    return {
      success: true,
      data: { template },
    };
  });

  fastify.delete<{ Params: { id: string } }>('/:id', {
    preHandler: [fastify.requireRole(Role.ADMIN)],
  }, async (request, reply) => {
    const existing = await prisma.notificationTemplate.findUnique({
      where: { id: request.params.id },
    });

    if (!existing) {
      throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
    }

    await prisma.notificationTemplate.update({
      where: { id: request.params.id },
      data: { status: TemplateStatus.DEPRECATED, deprecatedAt: new Date() },
    });

    return {
      success: true,
      message: '模板已废弃',
    };
  });

  fastify.post<{
    Params: { id: string };
    Body: {
      context: RenderContext;
    };
  }>('/:id/render', async (request, reply) => {
    const { context } = request.body;

    const template = await prisma.notificationTemplate.findUnique({
      where: { id: request.params.id },
    });

    if (!template) {
      throw createError(ErrorCode.TEMPLATE_NOT_FOUND, '模板不存在');
    }

    const renderedContent = templateRenderer.render(template.content, context);

    return {
      success: true,
      data: {
        originalContent: template.content,
        renderedContent,
        context,
      },
    };
  });

  fastify.post<{
    Body: {
      content: string;
      context: RenderContext;
    };
  }>('/render', async (request, reply) => {
    const { content, context } = request.body;

    const renderedContent = templateRenderer.render(content, context);
    const variables = templateRenderer.extractVariables(content);

    return {
      success: true,
      data: {
        originalContent: content,
        renderedContent,
        variables,
        context,
      },
    };
  });
}
