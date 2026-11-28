import { and, count, desc, eq, gte, lt, type SQL } from "drizzle-orm";
import { getDb, type DbOrTx } from "../db/index.ts";
import { auditLogs, users } from "../db/schema.ts";
import type { AuditLogQuery } from "../schemas/auditLogSchema.ts";

export interface AuditEntry {
  userId: number;
  action: string;
  targetTable: string;
  targetId: number;
  metadata?: unknown;
}

// Kolom yang dibaca untuk daftar dan detail. userName/userEmail dari JOIN USERS.
const auditColumns = {
  id: auditLogs.id,
  userId: auditLogs.userId,
  userName: users.name,
  userEmail: users.email,
  action: auditLogs.action,
  targetTable: auditLogs.targetTable,
  targetId: auditLogs.targetId,
  metadata: auditLogs.metadata,
  createdAt: auditLogs.createdAt,
};

// "2026-11-24" -> awal hari itu (00:00 waktu server, WIB di laptop).
function startOfDay(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

// "2026-11-24" -> awal hari BERIKUTNYA. Dipakai dengan "<" supaya
// seluruh tanggal "to" ikut (inklusif sampai 23:59:59.999...).
function startOfNextDay(value: string): Date {
  const date = startOfDay(value);
  date.setDate(date.getDate() + 1);
  return date;
}

// Semua filter digabung dengan AND. Drizzle mengirim nilainya sebagai
// parameter (@par0, @par1, ...), bukan ditempel ke teks SQL.
function buildWhere(query: AuditLogQuery): SQL | undefined {
  const conditions: SQL[] = [];
  if (query.action) conditions.push(eq(auditLogs.action, query.action));
  if (query.targetTable)
    conditions.push(eq(auditLogs.targetTable, query.targetTable));
  if (query.targetId) conditions.push(eq(auditLogs.targetId, query.targetId));
  if (query.userId) conditions.push(eq(auditLogs.userId, query.userId));
  if (query.from)
    conditions.push(gte(auditLogs.createdAt, startOfDay(query.from)));
  if (query.to)
    conditions.push(lt(auditLogs.createdAt, startOfNextDay(query.to)));
  return conditions.length > 0 ? and(...conditions) : undefined;
}

export class AuditLogRepository {
  // tx diisi kalau insert harus ikut transaksi mutasi data (menu/warung/review).
  // Tanpa tx, insert berdiri sendiri (dipakai LOGIN/LOGOUT yang best-effort).
  async insert(entry: AuditEntry, tx?: DbOrTx): Promise<void> {
    const db = tx ?? (await getDb());
    await db.insert(auditLogs).values({
      userId: entry.userId,
      action: entry.action,
      targetTable: entry.targetTable,
      targetId: entry.targetId,
      metadata:
        entry.metadata === undefined ? null : JSON.stringify(entry.metadata),
    });
  }

  // Pagination dikerjakan di database: OFFSET ... FETCH NEXT ...
  async findPage(query: AuditLogQuery) {
    const db = await getDb();
    const where = buildWhere(query);

    const rows = await db
      .select(auditColumns)
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(where)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .offset((query.page - 1) * query.pageSize)
      .fetch(query.pageSize);

    // total dihitung dari baris yang lolos filter, bukan seluruh tabel.
    const totals = await db
      .select({ total: count() })
      .from(auditLogs)
      .where(where);

    return { rows, total: Number(totals[0]?.total ?? 0) };
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select(auditColumns)
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(eq(auditLogs.id, id));
    return rows[0];
  }
}
