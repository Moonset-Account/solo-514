import { Router, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../utils/prisma';
import { sendSuccess, sendError, sendSystemError } from '../utils/response';
import { ErrorCodes } from '../utils/errorCodes';
import { authenticate, requireRole } from '../middlewares/auth';
import { renderTemplate, extractVariablesFromContent, TemplateVariable } from '../utils/templateRenderer';
import { logAuditFromRequest } from '../utils/auditLogger';

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * /api/templates:
 *   post:
 *     summary: 创建通知模板
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.post('/', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { content, variables, ...data } = req.body;

    const extractedVars = extractVariablesFromContent(content);
    const templateVariables = variables || {};
    for (const v of extractedVars) {
      if (!templateVariables[v]) {
        templateVariables[v] = {
          type: 'string',
          required: true,
          description: v,
        };
      }
    }

    const template = await prisma.notificationTemplate.create({
      data: {
        ...data,
        content,
        variables: JSON.stringify(templateVariables),
        createdBy: req.user!.userId,
      },
    });

    await logAuditFromRequest(req, 'CREATE', 'NotificationTemplate', {
      resourceId: template.id,
      newValue: template,
    });

    return sendSuccess(res, template);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates:
 *   get:
 *     summary: 查询通知模板列表
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      name,
      channel,
      status,
      page = 1,
      pageSize = 20,
    } = req.query;

    const where: any = {};

    if (name) {
      where.name = { contains: String(name) };
    }
    if (channel) {
      where.channel = String(channel);
    }
    if (status) {
      where.status = String(status);
    }

    const [list, total] = await Promise.all([
      prisma.notificationTemplate.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notificationTemplate.count({ where }),
    ]);

    return sendSuccess(res, { list, total, page: Number(page), pageSize: Number(pageSize) });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates/{id}:
 *   get:
 *     summary: 获取通知模板详情
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const template = await prisma.notificationTemplate.findUnique({
      where: { id: req.params.id },
    });

    if (!template) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND, undefined, 404);
    }

    return sendSuccess(res, template);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates/{id}/render:
 *   post:
 *     summary: 渲染模板内容
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.post('/:id/render', async (req: Request, res: Response) => {
  try {
    const template = await prisma.notificationTemplate.findUnique({
      where: { id: req.params.id },
    });

    if (!template) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND, undefined, 404);
    }

    const variables = req.body.variables || {};
    let templateVariables: Record<string, TemplateVariable> = {};
    try {
      templateVariables = JSON.parse(template.variables);
    } catch (e) {
      templateVariables = {};
    }
    const result = renderTemplate(
      template.content,
      template.subject,
      variables,
      templateVariables
    );

    if (!result.success) {
      return sendError(res, ErrorCodes.TEMPLATE_VARIABLE_MISSING, JSON.stringify(result.errors));
    }

    return sendSuccess(res, {
      content: result.content,
      subject: result.subject,
    });
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates/{id}/version:
 *   post:
 *     summary: 创建新版本模板
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.post('/:id/version', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const oldTemplate = await prisma.notificationTemplate.findUnique({
      where: { id: req.params.id },
    });

    if (!oldTemplate) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND, undefined, 404);
    }

    const { content, subject, version, variables } = req.body;

    const newTemplate = await prisma.notificationTemplate.create({
      data: {
        name: oldTemplate.name,
        channel: oldTemplate.channel,
        version: version || `v${Date.now()}`,
        content: content || oldTemplate.content,
        subject: subject !== undefined ? subject : oldTemplate.subject,
        variables: variables ? JSON.stringify(variables) : oldTemplate.variables,
        isDefault: false,
        status: 'DRAFT',
        createdBy: req.user!.userId,
      },
    });

    await logAuditFromRequest(req, 'CREATE_VERSION', 'NotificationTemplate', {
      resourceId: newTemplate.id,
      newValue: newTemplate,
    });

    return sendSuccess(res, newTemplate);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates/{id}:
 *   put:
 *     summary: 更新通知模板
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.put('/:id', requireRole('ADMIN', 'OPERATOR'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const oldTemplate = await prisma.notificationTemplate.findUnique({ where: { id } });
    if (!oldTemplate) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND, undefined, 404);
    }

    const template = await prisma.notificationTemplate.update({
      where: { id },
      data,
    });

    await logAuditFromRequest(req, 'UPDATE', 'NotificationTemplate', {
      resourceId: template.id,
      oldValue: oldTemplate,
      newValue: template,
    });

    return sendSuccess(res, template);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

/**
 * @swagger
 * /api/templates/{id}:
 *   delete:
 *     summary: 删除通知模板
 *     tags: [通知模板]
 *     security:
 *       - BearerAuth: []
 */
router.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const template = await prisma.notificationTemplate.findUnique({ where: { id } });
    if (!template) {
      return sendError(res, ErrorCodes.TEMPLATE_NOT_FOUND, undefined, 404);
    }

    await prisma.notificationTemplate.delete({ where: { id } });

    await logAuditFromRequest(req, 'DELETE', 'NotificationTemplate', {
      resourceId: id,
      oldValue: template,
    });

    return sendSuccess(res, null);
  } catch (err) {
    return sendSystemError(res, err);
  }
});

export default router;
