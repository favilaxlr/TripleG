import { Router } from "express";
import * as workOrderController from "../controllers/workOrderController";
import { authenticate, authorize } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { upload } from "../utils/upload";
import {
  createWorkOrderSchema,
  updateWorkOrderSchema,
} from "../validations/schemas";

const router = Router();

router.use(authenticate);

router.get(
  "/meta/techs",
  authorize("ADMIN"),
  asyncHandler(workOrderController.listTechs)
);

router.get(
  "/meta/clients",
  authorize("ADMIN"),
  asyncHandler(workOrderController.listClients)
);

router.get(
  "/summary/time",
  authorize("ADMIN"),
  asyncHandler(workOrderController.timeSummary)
);

router.get(
  "/",
  authorize("ADMIN", "TECH", "CLIENT"),
  asyncHandler(workOrderController.listWorkOrders)
);

router.get(
  "/:id",
  authorize("ADMIN", "TECH", "CLIENT"),
  asyncHandler(workOrderController.getWorkOrder)
);

router.post(
  "/",
  authorize("ADMIN"),
  validateBody(createWorkOrderSchema),
  asyncHandler(workOrderController.createWorkOrder)
);

router.patch(
  "/:id",
  authorize("ADMIN", "TECH"),
  validateBody(updateWorkOrderSchema),
  asyncHandler(workOrderController.updateWorkOrder)
);

router.post(
  "/:id/check-in",
  authorize("TECH"),
  asyncHandler(workOrderController.checkIn)
);

router.post(
  "/:id/check-out",
  authorize("TECH"),
  asyncHandler(workOrderController.checkOut)
);

router.post(
  "/:id/timer/start",
  authorize("ADMIN", "TECH"),
  asyncHandler(workOrderController.startWorkTimer)
);

router.post(
  "/:id/timer/stop",
  authorize("ADMIN", "TECH"),
  asyncHandler(workOrderController.stopWorkTimer)
);

router.post(
  "/:id/photos/:kind",
  authorize("ADMIN", "TECH"),
  upload.array("photos", 8),
  asyncHandler(workOrderController.uploadEvidencePhotos)
);

export default router;
