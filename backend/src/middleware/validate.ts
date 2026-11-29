import type { NextFunction, Request, Response } from "express";
import type { z } from "zod";

export function validateBody<T extends z.ZodType>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_form";
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      const firstMessage =
        parsed.error.issues[0]?.message || "Datos de entrada inválidos";
      res.status(400).json({
        message: firstMessage,
        fieldErrors,
      });
      return;
    }

    req.body = parsed.data;
    next();
  };
}
