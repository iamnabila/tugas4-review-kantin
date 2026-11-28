import {
  AuditLogRepository,
  type AuditEntry,
} from "../repositories/auditLogRepository.ts";
import type { DbOrTx } from "../db/index.ts";
import { AppError } from "../utils/AppError.ts";
import type { RequestContext } from "../utils/requestContext.ts";
import type {
  AuditLogPageDto,
  AuditLogResponseDto,
} from "../dtos/auditLogDto.ts";
import type { AuditLogQuery } from "../schemas/auditLogSchema.ts";

type AuditLogRow = NonNullable<
  Awaited<ReturnType<AuditLogRepository["findById"]>>
>;
type CurrentUser = { id: number; role: "admin" | "owner" | "customer" };

// metadata disimpan sebagai teks JSON, dikembalikan ke client sebagai objek.
function parseMetadata(value: string | null): unknown {
  if (value === null) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function toIso(value: Date | string | null): string {
  if (value === null) return "";
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString();
}

export class AuditLogService {
  private auditLogRepository: AuditLogRepository;

  constructor(
    auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {
    this.auditLogRepository = auditLogRepository;
  }

  private toDto(row: AuditLogRow): AuditLogResponseDto {
    return {
      id: row.id,
      userId: row.userId,
      userName: row.userName ?? null,
      userEmail: row.userEmail ?? null,
      action: row.action,
      targetTable: row.targetTable,
      targetId: row.targetId,
      metadata: parseMetadata(row.metadata),
      createdAt: toIso(row.createdAt),
    };
  }

  // Dipakai mutasi data. tx WAJIB diisi supaya audit ikut transaksi yang sama:
  // kalau insert audit gagal, perubahan datanya ikut dibatalkan.
  async record(entry: AuditEntry, tx: DbOrTx): Promise<void> {
    await this.auditLogRepository.insert(entry, tx);
  }

  // LOGIN dan LOGOUT bersifat best-effort: error ditangkap dan hanya dicatat
  // ke console, sehingga login/logout tetap berhasil.
  async recordAuth(
    action: "LOGIN" | "LOGOUT",
    user: CurrentUser,
    context: RequestContext,
  ): Promise<void> {
    try {
      await this.auditLogRepository.insert({
        userId: user.id,
        action,
        targetTable: "USERS",
        targetId: user.id,
        metadata: {
          role: user.role,
          ip_address: context.ipAddress,
          user_agent: context.userAgent,
          result: "success",
        },
      });
    } catch (error) {
      console.error(`Audit ${action} gagal dicatat:`, error);
    }
  }

  async list(query: AuditLogQuery): Promise<AuditLogPageDto> {
    const { rows, total } = await this.auditLogRepository.findPage(query);
    return {
      items: rows.map((row) => this.toDto(row)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async getById(id: number): Promise<AuditLogResponseDto> {
    const row = await this.auditLogRepository.findById(id);
    if (!row) throw new AppError(404, "Catatan audit tidak ditemukan");
    return this.toDto(row);
  }
}
