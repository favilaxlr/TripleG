import { Router } from "express";
import * as userController from "../controllers/userController";
import { authenticate, authorize } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import { asyncHandler } from "../utils/asyncHandler";
import {
  adminCreateUserSchema,
  adminUpdateUserSchema,
} from "../validations/schemas";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/", asyncHandler(userController.listUsers));

router.post(
  "/",
  validateBody(adminCreateUserSchema),
  asyncHandler(userController.createUser)
);

router.patch(
  "/:id",
  validateBody(adminUpdateUserSchema),
  asyncHandler(userController.updateUser)
);

router.delete("/:id", asyncHandler(userController.deleteUser));

export default router;
