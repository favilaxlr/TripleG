import { Router } from "express";
import * as crewController from "../controllers/crewController";
import { authenticate, authorize } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import { createCrewSchema, updateCrewSchema } from "../validations/schemas";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/", asyncHandler(crewController.listCrews));

router.post(
  "/",
  validateBody(createCrewSchema),
  asyncHandler(crewController.createCrew)
);

router.patch(
  "/:id",
  validateBody(updateCrewSchema),
  asyncHandler(crewController.updateCrew)
);

router.delete("/:id", asyncHandler(crewController.deleteCrew));

export default router;
