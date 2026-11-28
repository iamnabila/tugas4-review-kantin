import api from "./http";
import type {
  ApiSuccess,
  AuditFilter,
  AuditLog,
  AuditLogPage,
} from "../types/api";

// GET /audit-logs  -> { status, data: { items, pagination } }
export async function getAuditLogs(
  filter: AuditFilter,
  page: number,
  pageSize: number,
) {
  // hanya kirim filter yang diisi; parameter kosong tidak ikut dikirim
  const params: Record<string, string | number> = { page, pageSize };
  for (const [key, value] of Object.entries(filter)) {
    if (value.trim() !== "") params[key] = value.trim();
  }
  const res = await api.get<ApiSuccess<AuditLogPage>>("/audit-logs", {
    params,
  });
  return res.data.data;
}

// GET /audit-logs/:id  -> { status, data }
export async function getAuditLog(id: number) {
  const res = await api.get<ApiSuccess<AuditLog>>(`/audit-logs/${id}`);
  return res.data.data;
}
