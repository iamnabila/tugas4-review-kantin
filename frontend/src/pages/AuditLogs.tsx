import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { getAuditLogs } from "../lib/auditApi";
import { getErrorMessage, getFieldErrors } from "../lib/errors";
import type { AuditFilter, AuditLog, AuditPagination } from "../types/api";
import AuditDetailModal from "../components/AuditDetailModal";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import { formatDateTime } from "../utils/format";
import { ui } from "../utils/ui";

const EMPTY_FILTER: AuditFilter = {
  action: "",
  targetTable: "",
  targetId: "",
  userId: "",
  from: "",
  to: "",
};

// Saran nilai untuk input (tetap boleh diketik manual)
const ACTIONS = [
  "LOGIN",
  "LOGOUT",
  "CREATE_MENU",
  "UPDATE_MENU",
  "DELETE_MENU",
  "CREATE_STALL",
  "UPDATE_STALL",
  "DELETE_STALL",
  "CREATE_REVIEW",
  "DELETE_REVIEW",
];
const TABLES = ["USERS", "MENU_ITEMS", "STALLS", "REVIEWS"];
const PAGE_SIZES = [10, 20, 50];

const actionColor = (action: string) =>
  action === "LOGIN" || action === "LOGOUT"
    ? "bg-kunyit"
    : action.startsWith("DELETE")
      ? "bg-bata text-white"
      : action.startsWith("CREATE")
        ? "bg-daun"
        : "bg-white";

export default function AuditLogs() {
  // draft = yang sedang diketik, applied = yang benar-benar dikirim ke backend
  const [draft, setDraft] = useState<AuditFilter>(EMPTY_FILTER);
  const [applied, setApplied] = useState<AuditFilter>(EMPTY_FILTER);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [items, setItems] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<AuditPagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setFieldErrors({});
    try {
      const data = await getAuditLogs(applied, page, pageSize);
      setItems(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(getErrorMessage(err));
      setFieldErrors(getFieldErrors(err)); // error 400 per field dari backend
      setItems([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [applied, page, pageSize]);

  useEffect(() => {
    load();
  }, [load]);

  function update(key: keyof AuditFilter, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function applyFilter(e: FormEvent) {
    e.preventDefault();
    setApplied(draft);
    setPage(1); // filter baru selalu mulai dari halaman 1
  }

  function resetFilter() {
    setDraft(EMPTY_FILTER);
    setApplied(EMPTY_FILTER);
    setPage(1);
  }

  const isFiltered = Object.values(applied).some((v) => v.trim() !== "");
  const totalPages = pagination?.totalPages ?? 0;

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <span className={ui.eyebrow}>Khusus admin</span>
        <h1 className={`${ui.title} text-5xl`}>Audit Log</h1>
        <p>
          Jejak aktivitas login, logout, dan perubahan data. Hanya bisa dibaca.
        </p>
      </div>

      {/* ---------- Filter ---------- */}
      <form
        onSubmit={applyFilter}
        aria-label="Filter audit log"
        className={`${ui.panel} p-5 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`}
      >
        <Field label="Aksi" error={fieldErrors.action}>
          <input
            list="daftar-aksi"
            value={draft.action}
            onChange={(e) => update("action", e.target.value)}
            maxLength={50}
            placeholder="cth. LOGOUT"
            className={fieldErrors.action ? ui.inputError : ui.input}
          />
          <datalist id="daftar-aksi">
            {ACTIONS.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </Field>

        <Field label="Tabel target" error={fieldErrors.targetTable}>
          <select
            value={draft.targetTable}
            onChange={(e) => update("targetTable", e.target.value)}
            className={fieldErrors.targetTable ? ui.inputError : ui.input}
          >
            <option value="">Semua tabel</option>
            {TABLES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Target ID" error={fieldErrors.targetId}>
          <input
            type="number"
            min={1}
            step={1}
            value={draft.targetId}
            onChange={(e) => update("targetId", e.target.value)}
            placeholder="cth. 1"
            className={fieldErrors.targetId ? ui.inputError : ui.input}
          />
        </Field>

        <Field label="User ID" error={fieldErrors.userId}>
          <input
            type="number"
            min={1}
            step={1}
            value={draft.userId}
            onChange={(e) => update("userId", e.target.value)}
            placeholder="cth. 1"
            className={fieldErrors.userId ? ui.inputError : ui.input}
          />
        </Field>

        <Field label="Dari tanggal" error={fieldErrors.from}>
          <input
            type="date"
            value={draft.from}
            onChange={(e) => update("from", e.target.value)}
            className={fieldErrors.from ? ui.inputError : ui.input}
          />
        </Field>

        <Field label="Sampai tanggal" error={fieldErrors.to}>
          <input
            type="date"
            value={draft.to}
            onChange={(e) => update("to", e.target.value)}
            className={fieldErrors.to ? ui.inputError : ui.input}
          />
        </Field>

        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-3">
          <button type="submit" className={ui.btnPrimary}>
            Terapkan filter
          </button>
          <button
            type="button"
            onClick={resetFilter}
            className={ui.btnSecondary}
          >
            Reset
          </button>
        </div>
      </form>

      {/* ---------- Tabel ---------- */}
      <section aria-label="Daftar audit log">
        {loading ? (
          <Loading text="Memuat audit log…" />
        ) : error ? (
          <ErrorMessage
            message={
              Object.keys(fieldErrors).length > 0
                ? `${error}: ${Object.values(fieldErrors).join(", ")}`
                : error
            }
            onRetry={load}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={isFiltered ? "Tidak ada yang cocok" : "Belum ada catatan"}
            message={
              isFiltered
                ? "Tidak ada catatan audit yang lolos semua filter."
                : "Catatan audit akan muncul setelah ada aktivitas."
            }
            actionLabel={isFiltered ? "Hapus filter" : undefined}
            onAction={isFiltered ? resetFilter : undefined}
          />
        ) : (
          <div className={`${ui.panel} flex flex-col`}>
            <div
              className={`${ui.eyebrow} bg-arang text-white px-5 py-3 flex flex-wrap justify-between gap-4`}
            >
              <span>Audit log</span>
              <span>{pagination?.total ?? 0} catatan</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className={`${ui.eyebrow} border-b-[3px] border-arang`}>
                  <tr>
                    <th className="p-3">ID</th>
                    <th className="p-3">Waktu</th>
                    <th className="p-3">Pengguna</th>
                    <th className="p-3">Aksi</th>
                    <th className="p-3">Target</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((log) => (
                    <tr key={log.id} className="border-b-2 border-arang/20">
                      <td className="p-3 font-mono">#{log.id}</td>
                      <td className="p-3 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="p-3">
                        <div className="font-bold">{log.userName ?? "-"}</div>
                        <div className="text-sm">
                          ID {log.userId} · {log.userEmail ?? "-"}
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`${ui.tag} ${actionColor(log.action)}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="p-3 font-mono">
                        {log.targetTable} #{log.targetId}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => setSelectedId(log.id)}
                          className="h-10 px-3 border-[3px] border-arang bg-white font-extrabold uppercase"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ---------- Pagination ---------- */}
            <nav
              aria-label="Halaman"
              className="flex flex-wrap border-t-[3px] border-arang"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="flex-[1_1_160px] h-14 font-extrabold uppercase border-r-[3px] border-arang bg-white disabled:bg-neutral-200 disabled:text-neutral-500"
              >
                ← Sebelumnya
              </button>
              <span className="flex-[1_1_200px] flex items-center justify-center gap-3 font-mono font-bold">
                HAL {page} / {totalPages}
                <select
                  aria-label="Jumlah per halaman"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-9 px-2 border-2 border-arang bg-white"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}/hal
                    </option>
                  ))}
                </select>
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="flex-[1_1_160px] h-14 font-extrabold uppercase border-l-[3px] border-arang bg-arang text-white disabled:bg-neutral-200 disabled:text-neutral-500"
              >
                Berikutnya →
              </button>
            </nav>
          </div>
        )}
      </section>

      {selectedId !== null && (
        <AuditDetailModal id={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </main>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className={ui.eyebrow}>{label}</span>
      {children}
      {error && <span className={ui.fieldError}>{error}</span>}
    </label>
  );
}
