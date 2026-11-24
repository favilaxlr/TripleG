import { Router } from "express";
import { dashboardStats } from "../controllers/statsController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import authRoutes from "./authRoutes";
import quoteRoutes from "./quoteRoutes";
import serviceRoutes from "./serviceRoutes";
import workOrderRoutes from "./workOrderRoutes";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "triple-g-backend",
    message: "API ready — Paso 2",
    timestamp: new Date().toISOString(),
  });
});

router.get(
  "/admin/stats",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(dashboardStats)
);

router.use("/auth", authRoutes);
router.use("/services", serviceRoutes);
router.use("/quotes", quoteRoutes);
router.use("/work-orders", workOrderRoutes);

export default router;
