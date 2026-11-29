import { Router } from "express";
import * as authController from "../controllers/authController";
import { authenticate, optionalAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../validations/schemas";

const router = Router();

router.post(
  "/register",
  optionalAuth,
  validateBody(registerSchema),
  asyncHandler(authController.register)
);
router.post("/login", validateBody(loginSchema), asyncHandler(authController.login));
router.get("/me", authenticate, asyncHandler(authController.me));
router.patch(
  "/me",
  authenticate,
  validateBody(updateProfileSchema),
  asyncHandler(authController.updateProfile)
);
router.patch(
  "/push-token",
  authenticate,
  asyncHandler(authController.updatePushToken)
);

export default router;
