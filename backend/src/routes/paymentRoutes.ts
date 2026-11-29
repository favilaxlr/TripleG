import { Router } from "express";
import * as paymentController from "../controllers/paymentController";
import { authenticate, authorize } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { confirmPaymentMethodSchema } from "../validations/schemas";

const router = Router();

router.use(authenticate);

router.get("/config", asyncHandler(paymentController.getPaymentConfig));

router.get(
  "/methods",
  authorize("CLIENT", "ADMIN"),
  asyncHandler(paymentController.listPaymentMethods)
);

router.post(
  "/setup-intent",
  authorize("CLIENT"),
  asyncHandler(paymentController.createSetupIntent)
);

router.post(
  "/methods/confirm",
  authorize("CLIENT"),
  validateBody(confirmPaymentMethodSchema),
  asyncHandler(paymentController.confirmPaymentMethod)
);

router.patch(
  "/methods/:paymentMethodId/default",
  authorize("CLIENT"),
  asyncHandler(paymentController.setDefaultPaymentMethod)
);

router.delete(
  "/methods/:paymentMethodId",
  authorize("CLIENT"),
  asyncHandler(paymentController.deletePaymentMethod)
);

export default router;
