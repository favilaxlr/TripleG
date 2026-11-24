import { Router } from "express";
import * as workOrderController from "../controllers/workOrderController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { upload } from "../utils/upload";

const router = Router();

router.use(authenticate);

router.get(
  "/meta/techs",
  authorize("ADMIN"),
  asyncHandler(workOrderController.listTechs)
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
  asyncHandler(workOrderController.createWorkOrder)
);

router.patch(
  "/:id",
  authorize("ADMIN", "TECH"),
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
  "/:id/photos/:kind",
  authorize("ADMIN", "TECH"),
  upload.array("photos", 8),
  asyncHandler(workOrderController.uploadEvidencePhotos)
);

export default router;
