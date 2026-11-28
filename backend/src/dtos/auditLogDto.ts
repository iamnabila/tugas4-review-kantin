// userName dan userEmail TIDAK disimpan di AUDIT_LOGS. Keduanya diambil dari
// tabel USERS lewat JOIN saat data dibaca.
export interface AuditLogResponseDto {
  id: number;
  userId: number;
  userName: string | null;
  userEmail: string | null;
  action: string;
  targetTable: string;
  targetId: number;
  metadata: unknown;
  createdAt: string;
}

export interface AuditLogPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AuditLogPageDto {
  items: AuditLogResponseDto[];
  pagination: AuditLogPagination;
}
