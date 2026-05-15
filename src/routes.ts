import Router from "@koa/router";
import { authMiddleware, requireRoles } from "./middleware/auth";
import * as authController from "./controllers/authController";
import * as applicationController from "./controllers/applicationController";
import * as screeningController from "./controllers/screeningController";
import * as reviewController from "./controllers/reviewController";
import * as statisticsController from "./controllers/statisticsController";

const router = new Router({ prefix: "/api" });

router.post("/auth/login", authController.loginHandler);
router.get("/auth/me", authMiddleware, authController.getCurrentUserHandler);

router.get("/applications", authMiddleware, applicationController.getApplicationsHandler);
router.get("/applications/:id", authMiddleware, applicationController.getApplicationByIdHandler);
router.post("/applications", authMiddleware, requireRoles("applicant", "admin"), applicationController.createApplicationHandler);
router.post("/applications/:id/submit", authMiddleware, applicationController.submitApplicationHandler);
router.post("/applications/:id/attachments", authMiddleware, applicationController.addAttachmentHandler);
router.post("/applications/batch-update", authMiddleware, requireRoles("admin"), applicationController.batchUpdateStatusHandler);

router.post("/screening/:id/execute", authMiddleware, requireRoles("reviewer", "admin"), screeningController.executeScreeningHandler);
router.get("/screening/rules", authMiddleware, screeningController.getScreeningRulesHandler);
router.get("/screening/priority-queue", authMiddleware, requireRoles("reviewer", "admin"), screeningController.getPriorityQueueHandler);

router.post("/review/:id/claim", authMiddleware, requireRoles("reviewer", "admin"), reviewController.claimApplicationHandler);
router.post("/review/:id/release", authMiddleware, requireRoles("reviewer", "admin"), reviewController.releaseApplicationHandler);
router.post("/review/:id/approve", authMiddleware, requireRoles("reviewer", "admin"), reviewController.approveApplicationHandler);
router.post("/review/:id/reject", authMiddleware, requireRoles("reviewer", "admin"), reviewController.rejectApplicationHandler);
router.post("/review/:id/return", authMiddleware, requireRoles("reviewer", "admin"), reviewController.returnApplicationHandler);

router.get("/statistics", authMiddleware, statisticsController.getStatisticsHandler);
router.get("/export/applications", authMiddleware, statisticsController.exportApplicationsHandler);
router.get("/audit-logs", authMiddleware, requireRoles("admin"), statisticsController.getAuditLogsHandler);

export { router };
