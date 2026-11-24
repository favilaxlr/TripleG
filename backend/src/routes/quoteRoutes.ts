import { Router } from "express";
import * as quoteController from "../controllers/quoteController";
import { authenticate, authorize, optionalAuth } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { upload } from "../utils/upload";

const router = Router();

router.post(
  "/",
  optionalAuth,
  upload.array("images", 8),
  asyncHandler(quoteController.createQuote)
);

router.get(
  "/",
  authenticate,
  authorize("ADMIN", "CLIENT"),
  asyncHandler(quoteController.listQuotes)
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
  asyncHandler(quoteController.updateQuote)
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
  asyncHandler(quoteController.convertQuoteToWorkOrder)
);

export default router;
