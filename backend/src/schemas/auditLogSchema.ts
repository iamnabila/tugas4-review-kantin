import { z } from "zod";

// Tanggal YYYY-MM-DD yang benar-benar ada di kalender (2026-02-31 ditolak).
const dateOnly = (field: "from" | "to") =>
  z
    .string({ error: `${field} harus berupa teks` })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${field} harus berformat YYYY-MM-DD`)
    .refine((value) => {
      const [year, month, day] = value.split("-").map(Number) as [
        number,
        number,
        number,
      ];
      const date = new Date(Date.UTC(year, month - 1, day));
      return (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      );
    }, `${field} bukan tanggal yang valid`);

const positiveInt = (field: string) =>
  z.coerce
    .number({ error: `${field} harus berupa angka` })
    .int(`${field} harus bilangan bulat`)
    .positive(`${field} harus bilangan bulat positif`);

const exactText = (field: string) =>
  z
    .string({ error: `${field} harus berupa teks` })
    .trim()
    .min(1, `${field} tidak boleh kosong`)
    .max(50, `${field} maksimal 50 karakter`);

// z.strictObject = parameter yang tidak dikenal langsung ditolak 400.
export const auditLogQuerySchema = z
  .strictObject(
    {
      page: z.coerce
        .number({ error: "page harus berupa angka" })
        .int("page harus bilangan bulat")
        .min(1, "page minimal 1")
        .default(1),
      pageSize: z.coerce
        .number({ error: "pageSize harus berupa angka" })
        .int("pageSize harus bilangan bulat")
        .min(1, "pageSize minimal 1")
        .max(100, "pageSize maksimal 100")
        .default(20),
      action: exactText("action").optional(),
      targetTable: exactText("targetTable").optional(),
      targetId: positiveInt("targetId").optional(),
      userId: positiveInt("userId").optional(),
      from: dateOnly("from").optional(),
      to: dateOnly("to").optional(),
    },
    {
      error: (iss) =>
        iss.code === "unrecognized_keys"
          ? `parameter tidak dikenal: ${iss.keys.join(", ")}`
          : undefined,
    },
  )
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: "from tidak boleh lebih besar dari to",
    path: ["from"],
  });

export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
