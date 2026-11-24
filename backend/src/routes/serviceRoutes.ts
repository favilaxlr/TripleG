import { Router } from "express";
import * as serviceController from "../controllers/serviceController";
import { authenticate, authorize, optionalAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.get(
  "/",
  optionalAuth,
  asyncHandler(serviceController.listServices)
);
router.get(
  "/:idOrSlug",
  optionalAuth,
  asyncHandler(serviceController.getService)
);
router.post(
  "/",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(serviceController.createService)
);
router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(serviceController.updateService)
);
router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(serviceController.deactivateService)
);

export default router;
