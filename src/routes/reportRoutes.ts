import { Router } from 'express';
import { UserRole } from '../types/enums';
import { authenticate, requireRoles } from '../middleware/auth';
import { getStatistics, exportTopics, getChannelStats, createChannel } from '../controllers/reportController';

const router = Router();

/**
 * @swagger
 * /api/reports/statistics:
 *   get:
 *     summary: 获取统计数据
 *     tags: [统计报表]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/statistics', authenticate, getStatistics);

/**
 * @swagger
 * /api/reports/export:
 *   get:
 *     summary: 导出选题数据
 *     tags: [统计报表]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [json, xlsx]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/export', authenticate, requireRoles(UserRole.ADMIN), exportTopics);

/**
 * @swagger
 * /api/reports/channels:
 *   get:
 *     summary: 获取渠道统计
 *     tags: [统计报表]
 *     security:
 *       - bearerAuth: []
 *   post:
 *     summary: 创建渠道
 *     tags: [统计报表]
 *     security:
 *       - bearerAuth: []
 */
router.get('/channels', authenticate, getChannelStats);
router.post('/channels', authenticate, requireRoles(UserRole.ADMIN), createChannel);

export default router;
