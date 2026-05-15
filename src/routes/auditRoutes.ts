import { Router } from 'express';
import { UserRole } from '../types/enums';
import { authenticate, requireRoles } from '../middleware/auth';
import { getAuditLogs, getTopicAuditLogs } from '../controllers/auditController';

const router = Router();

/**
 * @swagger
 * /api/audit:
 *   get:
 *     summary: 获取审计日志列表
 *     tags: [审计]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/', authenticate, requireRoles(UserRole.ADMIN), getAuditLogs);

/**
 * @swagger
 * /api/audit/topic/{topicId}:
 *   get:
 *     summary: 获取指定选题的审计日志
 *     tags: [审计]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: topicId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/topic/:topicId', authenticate, getTopicAuditLogs);

export default router;
