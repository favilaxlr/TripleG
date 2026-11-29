import { Router } from "express";
import * as proposalController from "../controllers/proposalController";
import { authenticate, authorize, optionalAuth } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  convertProposalSchema,
  createProposalSchema,
  declineProposalSchema,
  signProposalSchema,
  updateProposalSchema,
} from "../validations/schemas";

const router = Router();

// Public token-guarded signing endpoints (must be registered before /:id)
router.get(
  "/public/:token",
  asyncHandler(proposalController.getPublicProposal)
);

router.post(
  "/public/:token/sign",
  optionalAuth,
  validateBody(signProposalSchema),
  asyncHandler(proposalController.signPublicProposal)
);

router.post(
  "/public/:token/decline",
  validateBody(declineProposalSchema),
  asyncHandler(proposalController.declinePublicProposal)
);

// Authenticated endpoints
router.post(
  "/",
  authenticate,
  authorize("ADMIN", "TECH"),
  validateBody(createProposalSchema),
  asyncHandler(proposalController.createProposal)
);

router.get(
  "/",
  authenticate,
  authorize("ADMIN", "TECH", "CLIENT"),
  asyncHandler(proposalController.listProposals)
);

router.get(
  "/:id",
  authenticate,
  authorize("ADMIN", "TECH", "CLIENT"),
  asyncHandler(proposalController.getProposal)
);

router.patch(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  validateBody(updateProposalSchema),
  asyncHandler(proposalController.updateProposal)
);

router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(proposalController.deleteProposal)
);

router.post(
  "/:id/convert",
  authenticate,
  authorize("ADMIN"),
  validateBody(convertProposalSchema),
  asyncHandler(proposalController.convertProposalToWorkOrder)
);

export default router;
