import assert from "node:assert/strict";
import test from "node:test";
import { auditLogQuerySchema } from "../src/schemas/auditLogSchema.ts";

// Ambil daftar field yang error (format sama dengan middleware validate).
function errorFields(raw: unknown): string[] {
  const result = auditLogQuerySchema.safeParse(raw);
  assert.equal(
    result.success,
    false,
    `${JSON.stringify(raw)} seharusnya ditolak`,
  );
  return result.error!.issues.map(
    (i) => i.path.map(String).join(".") || "query",
  );
}

test("query kosong memakai default page=1 dan pageSize=20", () => {
  const q = auditLogQuerySchema.parse({});
  assert.equal(q.page, 1);
  assert.equal(q.pageSize, 20);
});

test("targetId dan userId diubah dari teks ke angka", () => {
  const q = auditLogQuerySchema.parse({ targetId: "3", userId: "1" });
  assert.equal(q.targetId, 3);
  assert.equal(q.userId, 1);
});

test("page 0/negatif dan pageSize di luar 1-100 ditolak", () => {
  assert.deepEqual(errorFields({ page: "0" }), ["page"]);
  assert.deepEqual(errorFields({ page: "-2" }), ["page"]);
  assert.deepEqual(errorFields({ pageSize: "0" }), ["pageSize"]);
  assert.deepEqual(errorFields({ pageSize: "101" }), ["pageSize"]);
});

test("targetId dan userId harus bilangan bulat positif", () => {
  for (const value of ["0", "-1", "1.5", "abc"]) {
    assert.ok(errorFields({ targetId: value }).includes("targetId"));
    assert.ok(errorFields({ userId: value }).includes("userId"));
  }
});

test("action dan targetTable maksimal 50 karakter", () => {
  assert.deepEqual(errorFields({ action: "A".repeat(51) }), ["action"]);
  assert.deepEqual(errorFields({ targetTable: "T".repeat(51) }), [
    "targetTable",
  ]);
});

test("tanggal salah format atau tidak ada di kalender ditolak", () => {
  for (const value of [
    "24-11-2026",
    "2026/11/24",
    "2026-02-30",
    "2026-13-01",
  ]) {
    assert.ok(errorFields({ from: value }).includes("from"), value);
  }
});

test("from lebih besar dari to ditolak", () => {
  assert.deepEqual(errorFields({ from: "2026-11-30", to: "2026-11-01" }), [
    "from",
  ]);
});

test("parameter yang tidak dikenal ditolak", () => {
  assert.deepEqual(errorFields({ sort: "asc" }), ["query"]);
});
