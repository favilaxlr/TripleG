import { Router } from "express";
import { adminReports, dashboardStats } from "../controllers/statsController";
import { authenticate, authorize } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import authRoutes from "./authRoutes";
import crewRoutes from "./crewRoutes";
import paymentRoutes from "./paymentRoutes";
import proposalRoutes from "./proposalRoutes";
import quoteRoutes from "./quoteRoutes";
import serviceRoutes from "./serviceRoutes";
import statementRoutes from "./statementRoutes";
import userRoutes from "./userRoutes";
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

router.get(
  "/admin/reports",
  authenticate,
  authorize("ADMIN"),
  asyncHandler(adminReports)
);

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/crews", crewRoutes);
router.use("/payments", paymentRoutes);
router.use("/proposals", proposalRoutes);
router.use("/services", serviceRoutes);
router.use("/statements", statementRoutes);
router.use("/quotes", quoteRoutes);
router.use("/work-orders", workOrderRoutes);

export default router;
