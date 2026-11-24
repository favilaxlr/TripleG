import cors from "cors";
import express from "express";
import path from "path";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/errorHandler";
import apiRoutes from "./routes";

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use("/uploads", express.static(path.resolve(env.uploadDir)));
  app.use("/api", apiRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
