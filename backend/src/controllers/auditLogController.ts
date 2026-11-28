import type { Request, Response } from "express";
import { AuditLogService } from "../services/auditLogService.ts";
import type { AuditLogQuery } from "../schemas/auditLogSchema.ts";

export class AuditLogController {
  private auditLogService: AuditLogService;

  constructor(auditLogService: AuditLogService = new AuditLogService()) {
    this.auditLogService = auditLogService;
  }

  // GET /api/audit-logs?page=&pageSize=&action=&targetTable=&targetId=&userId=&from=&to=
  getAuditLogs = async (req: Request, res: Response) => {
    const query = req.validated!.query as AuditLogQuery;
    const data = await this.auditLogService.list(query);
    res.status(200).json({ status: "success", data });
  };

  // GET /api/audit-logs/:id
  getAuditLogById = async (req: Request, res: Response) => {
    const { id } = req.validated!.params as { id: number };
    const data = await this.auditLogService.getById(id);
    res.status(200).json({ status: "success", data });
  };
}
