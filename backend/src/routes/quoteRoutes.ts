import { Router } from "express";
import * as quoteController from "../controllers/quoteController";
import * as serviceQuoteController from "../controllers/serviceQuoteController";
import { authenticate, authorize, optionalAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { upload } from "../utils/upload";
import {
  convertQuoteSchema,
  createQuoteSchema,
  updateQuoteSchema,
} from "../validations/schemas";

const router = Router();

router.post(
  "/",
  optionalAuth,
  upload.array("images", 8),
  validateBody(createQuoteSchema),
  asyncHandler(quoteController.createQuote)
);

router.get(
  "/",
  authenticate,
  authorize("ADMIN", "CLIENT"),
  asyncHandler(quoteController.listQuotes)
);

router.get(
  "/assignees",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(quoteController.listAssignees)
);

router.post(
  "/next-number",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(quoteController.nextQuoteNumber)
);

router.get(
  "/builder",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(serviceQuoteController.listServiceQuotes)
);

router.post(
  "/builder",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(serviceQuoteController.createServiceQuote)
);

router.get(
  "/:id",
  authenticate,
  authorize("ADMIN", "CLIENT"),
  asyncHandler(quoteController.getQuote)
);

router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  validateBody(updateQuoteSchema),
  asyncHandler(quoteController.updateQuote)
);

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(quoteController.deleteQuote)
);

router.post(
  "/:id/images",
  authenticate,
  authorize("ADMIN", "CLIENT"),
  upload.array("images", 8),
  asyncHandler(quoteController.addQuoteImages)
);

router.post(
  "/:id/convert",
  authenticate,
  authorize("ADMIN"),
  validateBody(convertQuoteSchema),
  asyncHandler(quoteController.convertQuoteToWorkOrder)
);

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(quoteController.deleteQuote)
);

export default router;
