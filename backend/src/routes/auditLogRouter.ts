import { Router } from "express";
import { AuditLogController } from "../controllers/auditLogController.ts";
import { authenticate, authorize } from "../middlewares/auth.ts";
import { validate } from "../middlewares/validate.ts";
import { auditLogQuerySchema } from "../schemas/auditLogSchema.ts";
import { idParamSchema } from "../schemas/stallSchema.ts";

const auditLogRouter = Router();
const auditLogController = new AuditLogController();

// Semua endpoint audit: wajib login (401) dan wajib admin (403).
auditLogRouter.use(authenticate, authorize("admin"));

// Hanya GET. Tidak ada POST/PUT/PATCH/DELETE: audit ditulis oleh backend
// sendiri dan bersifat append-only.
auditLogRouter.get(
  "/",
  validate({ query: auditLogQuerySchema }),
  auditLogController.getAuditLogs,
);
auditLogRouter.get(
  "/:id",
  validate({ params: idParamSchema }),
  auditLogController.getAuditLogById,
);

export { auditLogRouter };
