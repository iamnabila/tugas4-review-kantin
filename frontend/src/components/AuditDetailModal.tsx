import { useEffect, useState } from "react";
import { getAuditLog } from "../lib/auditApi";
import { getErrorMessage } from "../lib/errors";
import type { AuditLog } from "../types/api";
import { formatDateTime } from "../utils/format";
import { ui } from "../utils/ui";

interface Props {
  id: number;
  onClose: () => void;
}

// Ambil satu nilai teks dari metadata (ip_address, user_agent, result, role).
function metaText(log: AuditLog, key: string): string {
  const value = log.metadata?.[key];
  return typeof value === "string" && value !== "" ? value : "-";
}

export default function AuditDetailModal({ id, onClose }: Props) {
  const [log, setLog] = useState<AuditLog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modal SELALU memanggil GET /audit-logs/:id, bukan memakai data dari tabel.
  useEffect(() => {
    let active = true;
    getAuditLog(id)
      .then((data) => active && setLog(data))
      .catch((err) => active && setError(getErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  // Tutup modal dengan tombol Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-arang/70 flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-detail-judul"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border-[3px] border-white shadow-[8px_8px_0_#BF4E37] flex flex-col"
      >
        <div className="flex items-center justify-between gap-4 bg-arang text-white px-5 py-3">
          <h2 id="audit-detail-judul" className={`${ui.title} text-2xl`}>
            Detail Audit #{id}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-10 w-10 border-[3px] border-white font-extrabold"
          >
            ✕
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {loading && <p className={ui.eyebrow}>Memuat detail…</p>}
          {error && (
            <p role="alert" className="bg-bata text-white p-4 font-semibold">
              {error}
            </p>
          )}

          {log && !loading && (
            <>
              <dl className="grid grid-cols-1 sm:grid-cols-2 border-[3px] border-arang">
                <Item label="Aksi" value={log.action} mono />
                <Item label="Waktu" value={formatDateTime(log.createdAt)} />
                <Item
                  label="Pengguna"
                  value={`${log.userName ?? "-"} (ID ${log.userId})`}
                />
                <Item label="Email" value={log.userEmail ?? "-"} />
                <Item
                  label="Target"
                  value={`${log.targetTable} #${log.targetId}`}
                  mono
                />
                <Item label="Hasil" value={metaText(log, "result")} />
                <Item
                  label="IP address"
                  value={metaText(log, "ip_address")}
                  mono
                />
                <Item label="Role" value={metaText(log, "role")} />
                <div className="sm:col-span-2 p-4 flex flex-col gap-1">
                  <dt className={ui.eyebrow}>User agent</dt>
                  <dd className="font-mono text-sm break-all">
                    {metaText(log, "user_agent")}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col gap-2">
                <span className={ui.eyebrow}>Metadata lengkap</span>
                <pre className="bg-arang text-kunyit p-4 text-sm overflow-x-auto">
                  {JSON.stringify(log.metadata, null, 2)}
                </pre>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`${ui.btnSecondary} self-end`}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

function Item({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="p-4 border-b-[3px] border-arang flex flex-col gap-1">
      <dt className={ui.eyebrow}>{label}</dt>
      <dd className={`${mono ? "font-mono" : "font-semibold"} break-all`}>
        {value}
      </dd>
    </div>
  );
}
