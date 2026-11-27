import "dotenv/config";
import mssql from "mssql";
import { drizzle } from "drizzle-orm/node-mssql";

const config: mssql.config = {
  server: process.env.DB_SERVER ?? "localhost",
  port: Number(process.env.DB_PORT ?? 1433),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  options: {
    encrypt: process.env.DB_ENCRYPT === "true",
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === "true",
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let poolPromise: Promise<mssql.ConnectionPool> | null = null;
let dbPromise: ReturnType<typeof buildDb> | null = null;

async function buildDb() {
  poolPromise ??= mssql.connect(config);
  const pool = await poolPromise;
  return drizzle({ client: pool });
}

export type Db = Awaited<ReturnType<typeof buildDb>>;
// Objek "tx" yang diterima callback db.transaction(...).
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
// Repository menerima salah satunya: db biasa atau tx (ikut transaksi).
export type DbOrTx = Db | Tx;

// Satu instance Drizzle dipakai ulang untuk seluruh aplikasi.
export function getDb() {
  if (!dbPromise) {
    dbPromise = buildDb().catch((error) => {
      dbPromise = null;
      poolPromise = null;
      throw error;
    });
  }
  return dbPromise;
}
// Menjalankan beberapa query dalam SATU transaksi. Kalau callback melempar
// error, semua perubahan (data bisnis + audit) di-rollback bersama.
export async function withTransaction<T>(work: (tx: Tx) => Promise<T>) {
  const db = await getDb();
  return db.transaction(work);
}
