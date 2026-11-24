import { Router } from "express";
import * as authController from "../controllers/authController";
import { authenticate, optionalAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.post(
  "/register",
  optionalAuth,
  asyncHandler(authController.register)
);
router.post("/login", asyncHandler(authController.login));
router.get("/me", authenticate, asyncHandler(authController.me));
router.patch(
  "/push-token",
  authenticate,
  asyncHandler(authController.updatePushToken)
);

export default router;
