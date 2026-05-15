import { Router } from 'express';
import { UserRole } from '../types/enums';
import { authenticate, requireRoles } from '../middleware/auth';
import {
  createTopic,
  getTopics,
  getTopicById,
  updateTopic,
  submitTopic,
  batchDeleteTopics,
  addAttachment,
  deleteAttachment
} from '../controllers/topicController';
import {
  runScreening,
  createRule,
  getRules,
  updateRule,
  deleteRule
} from '../controllers/screenController';
import {
  claimTopic,
  releaseTopic,
  addReview,
  finalApprove,
  finalReject,
  getReviewHistory
} from '../controllers/reviewController';

const router = Router();

/**
 * @swagger
 * /api/topics:
 *   post:
 *     summary: 创建选题
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 description: 选题标题
 *               description:
 *                 type: string
 *                 description: 选题描述
 *               author:
 *                 type: string
 *                 description: 作者
 *               wordCount:
 *                 type: number
 *                 description: 预计字数
 *               category:
 *                 type: string
 *                 description: 分类
 *               idempotencyKey:
 *                 type: string
 *                 description: 幂等键（防重复提交）
 *     responses:
 *       201:
 *         description: 创建成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     status:
 *                       type: string
 *       400:
 *         description: 请求参数错误
 *       401:
 *         description: 未授权
 *       409:
 *         description: 重复提交
 */
router.post('/', authenticate, createTopic);

/**
 * @swagger
 * /api/topics:
 *   get:
 *     summary: 分页查询选题列表
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: 每页条数
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [DRAFT, SUBMITTED, SCREEN_PASSED, SCREEN_REJECTED, REVIEWING, APPROVED, REJECTED, RESUBMITTED]
 *         description: 按状态过滤
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: 搜索关键词（标题/描述）
 *     responses:
 *       200:
 *         description: 查询成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     topics:
 *                       type: array
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *       401:
 *         description: 未授权
 */
router.get('/', authenticate, getTopics);

/**
 * @swagger
 * /api/topics/batch/delete:
 *   post:
 *     summary: 批量删除选题
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ids
 *             properties:
 *               ids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: 选题ID列表
 *     responses:
 *       200:
 *         description: 删除成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 */
router.post('/batch/delete', authenticate, requireRoles(UserRole.ADMIN), batchDeleteTopics);

/**
 * @swagger
 * /api/topics/rules:
 *   get:
 *     summary: 获取所有筛选规则
 *     tags: [规则管理]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 获取成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *       401:
 *         description: 未授权
 */
router.get('/rules', authenticate, getRules);

/**
 * @swagger
 * /api/topics/rules:
 *   post:
 *     summary: 创建筛选规则
 *     tags: [规则管理]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - conditionType
 *               - conditionValue
 *               - riskLevel
 *             properties:
 *               name:
 *                 type: string
 *               conditionType:
 *                 type: string
 *               conditionValue:
 *                 type: string
 *               riskLevel:
 *                 type: string
 *                 enum: [LOW, MEDIUM, HIGH, CRITICAL]
 *               description:
 *                 type: string
 *     responses:
 *       201:
 *         description: 创建成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 */
router.post('/rules', authenticate, requireRoles(UserRole.ADMIN), createRule);

/**
 * @swagger
 * /api/topics/rules/{id}:
 *   put:
 *     summary: 更新筛选规则
 *     tags: [规则管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               conditionValue:
 *                 type: string
 *               riskLevel:
 *                 type: string
 *               description:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: 更新成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 规则不存在
 */
router.put('/rules/:id', authenticate, requireRoles(UserRole.ADMIN), updateRule);

/**
 * @swagger
 * /api/topics/rules/{id}:
 *   delete:
 *     summary: 删除筛选规则
 *     tags: [规则管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 删除成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 规则不存在
 */
router.delete('/rules/:id', authenticate, requireRoles(UserRole.ADMIN), deleteRule);

/**
 * @swagger
 * /api/topics/attachments/{id}:
 *   delete:
 *     summary: 删除附件
 *     tags: [附件管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 删除成功
 *       401:
 *         description: 未授权
 *       404:
 *         description: 附件不存在
 */
router.delete('/attachments/:id', authenticate, deleteAttachment);

/**
 * @swagger
 * /api/topics/{id}:
 *   get:
 *     summary: 获取选题详情
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 获取成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *       401:
 *         description: 未授权
 *       404:
 *         description: 选题不存在
 */
router.get('/:id', authenticate, getTopicById);

/**
 * @swagger
 * /api/topics/{id}:
 *   put:
 *     summary: 更新选题
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               author:
 *                 type: string
 *               wordCount:
 *                 type: number
 *               category:
 *                 type: string
 *     responses:
 *       200:
 *         description: 更新成功
 *       401:
 *         description: 未授权
 *       404:
 *         description: 选题不存在
 */
router.put('/:id', authenticate, updateTopic);

/**
 * @swagger
 * /api/topics/{id}/submit:
 *   post:
 *     summary: 提交选题审核
 *     tags: [选题管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: 提交成功
 *       400:
 *         description: 状态转换无效
 *       401:
 *         description: 未授权
 *       404:
 *         description: 选题不存在
 */
router.post('/:id/submit', authenticate, submitTopic);

/**
 * @swagger
 * /api/topics/{topicId}/screen:
 *   post:
 *     summary: 执行规则初筛
 *     tags: [规则初筛]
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
 *         description: 初筛完成
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     screenResult:
 *                       type: object
 *                       properties:
 *                         score:
 *                           type: number
 *                         passed:
 *                           type: boolean
 *                         riskTags:
 *                           type: array
 *       400:
 *         description: 状态转换无效
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/screen', authenticate, requireRoles(UserRole.SCREENER, UserRole.ADMIN), runScreening);

/**
 * @swagger
 * /api/topics/{topicId}/attachments:
 *   post:
 *     summary: 添加附件
 *     tags: [附件管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: topicId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fileName
 *               - fileUrl
 *             properties:
 *               fileName:
 *                 type: string
 *               fileUrl:
 *                 type: string
 *               fileType:
 *                 type: string
 *     responses:
 *       201:
 *         description: 添加成功
 *       401:
 *         description: 未授权
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/attachments', authenticate, addAttachment);

/**
 * @swagger
 * /api/topics/{topicId}/claim:
 *   post:
 *     summary: 领取选题审核
 *     tags: [审核队列]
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
 *         description: 领取成功
 *       400:
 *         description: 状态转换无效
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/claim', authenticate, requireRoles(UserRole.REVIEWER, UserRole.ADMIN), claimTopic);

/**
 * @swagger
 * /api/topics/{topicId}/release:
 *   post:
 *     summary: 释放选题审核
 *     tags: [审核队列]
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
 *         description: 释放成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/release', authenticate, requireRoles(UserRole.REVIEWER, UserRole.ADMIN), releaseTopic);

/**
 * @swagger
 * /api/topics/{topicId}/review:
 *   post:
 *     summary: 提交审核意见
 *     tags: [人工复核]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: topicId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - comment
 *               - isApproved
 *             properties:
 *               comment:
 *                 type: string
 *               isApproved:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: 提交成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/review', authenticate, requireRoles(UserRole.REVIEWER, UserRole.ADMIN), addReview);

/**
 * @swagger
 * /api/topics/{topicId}/approve:
 *   post:
 *     summary: 终审通过
 *     tags: [终审]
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
 *         description: 审批成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/approve', authenticate, requireRoles(UserRole.ADMIN), finalApprove);

/**
 * @swagger
 * /api/topics/{topicId}/reject:
 *   post:
 *     summary: 终审驳回
 *     tags: [终审]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: topicId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               allowResubmit:
 *                 type: boolean
 *                 description: 是否允许重提
 *     responses:
 *       200:
 *         description: 驳回成功
 *       401:
 *         description: 未授权
 *       403:
 *         description: 权限不足
 *       404:
 *         description: 选题不存在
 */
router.post('/:topicId/reject', authenticate, requireRoles(UserRole.ADMIN), finalReject);

/**
 * @swagger
 * /api/topics/{topicId}/review-history:
 *   get:
 *     summary: 获取审核历史（意见链）
 *     tags: [审核管理]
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
 *         description: 获取成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *       401:
 *         description: 未授权
 *       404:
 *         description: 选题不存在
 */
router.get('/:topicId/review-history', authenticate, getReviewHistory);

export default router;
