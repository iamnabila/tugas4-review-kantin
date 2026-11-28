// Backend mengirim waktu UTC (akhiran Z). Tampilkan dalam WIB.
const formatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Asia/Jakarta",
});

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "-" : `${formatter.format(date)} WIB`;
}
