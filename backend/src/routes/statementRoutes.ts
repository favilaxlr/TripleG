import { Router } from "express";
import * as statementController from "../controllers/statementController";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { createStatementSchema } from "../validations/schemas";

const router = Router();

router.post(
  "/",
  validateBody(createStatementSchema),
  asyncHandler(statementController.createStatement)
);

router.get("/:token", asyncHandler(statementController.getStatement));

export default router;
