-- ============================================================
-- Tugas 5 - Audit Log System
-- Penyesuaian tabel dbo.AUDIT_LOGS:
--   1. created_at wajib terisi dan default memakai waktu UTC
--   2. index untuk urutan terbaru dan filter (action, target, user)
--   3. trigger append-only: UPDATE dan DELETE selalu ditolak
--   4. permission user aplikasi: hanya INSERT dan SELECT
-- Script ini idempoten: aman dijalankan berulang, data lama tidak dihapus.
-- Jalankan di SSMS memakai akun sa / Windows Authentication (bukan akun aplikasi).
-- ============================================================

USE review_kantin;
GO

SET XACT_ABORT ON;
GO

-- ------------------------------------------------------------
-- 1. Kolom created_at: isi baris lama yang masih NULL, lalu NOT NULL
-- ------------------------------------------------------------
-- Trigger append-only di bawah akan menolak UPDATE. Jika script dijalankan
-- ulang, trigger dimatikan sebentar khusus untuk perbaikan data lama ini.
IF OBJECT_ID(N'dbo.TR_AUDIT_LOGS_AppendOnly', N'TR') IS NOT NULL
    DISABLE TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly ON dbo.AUDIT_LOGS;
GO

UPDATE dbo.AUDIT_LOGS SET created_at = SYSUTCDATETIME() WHERE created_at IS NULL;
GO

-- Hapus default lama pada created_at (namanya bisa berbeda-beda), lalu
-- pasang default baru yang memakai waktu UTC.
DECLARE @dfName SYSNAME, @sql NVARCHAR(400);
SELECT @dfName = dc.name
FROM sys.default_constraints dc
JOIN sys.columns c
  ON c.object_id = dc.parent_object_id AND c.column_id = dc.parent_column_id
WHERE dc.parent_object_id = OBJECT_ID(N'dbo.AUDIT_LOGS')
  AND c.name = N'created_at';


IF @dfName IS NOT NULL
BEGIN
    SET @sql = N'ALTER TABLE dbo.AUDIT_LOGS DROP CONSTRAINT ' + QUOTENAME(@dfName);
    EXEC sp_executesql @sql;
END

-- Hanya dijalankan kalau kolom masih boleh NULL (sebelum index dibuat).
IF EXISTS (SELECT 1 FROM sys.columns
           WHERE object_id = OBJECT_ID(N'dbo.AUDIT_LOGS') AND name = N'created_at' AND is_nullable = 1)
    ALTER TABLE dbo.AUDIT_LOGS ALTER COLUMN created_at DATETIME2 NOT NULL;
GO

ALTER TABLE dbo.AUDIT_LOGS
    ADD CONSTRAINT DF_AUDIT_LOGS_created_at DEFAULT SYSUTCDATETIME() FOR created_at;
GO

-- ------------------------------------------------------------
-- 2. Index untuk halaman audit
-- ------------------------------------------------------------
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_AUDIT_LOGS_created_at' AND object_id = OBJECT_ID(N'dbo.AUDIT_LOGS'))
    CREATE INDEX IX_AUDIT_LOGS_created_at ON dbo.AUDIT_LOGS (created_at DESC, id DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_AUDIT_LOGS_user_created' AND object_id = OBJECT_ID(N'dbo.AUDIT_LOGS'))
    CREATE INDEX IX_AUDIT_LOGS_user_created ON dbo.AUDIT_LOGS (user_id, created_at DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_AUDIT_LOGS_target' AND object_id = OBJECT_ID(N'dbo.AUDIT_LOGS'))
    CREATE INDEX IX_AUDIT_LOGS_target ON dbo.AUDIT_LOGS (target_table, target_id, created_at DESC);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = N'IX_AUDIT_LOGS_action_created' AND object_id = OBJECT_ID(N'dbo.AUDIT_LOGS'))
    CREATE INDEX IX_AUDIT_LOGS_action_created ON dbo.AUDIT_LOGS (action, created_at DESC);
GO

-- ------------------------------------------------------------
-- 3. Trigger append-only (berlaku untuk SEMUA akun, termasuk sa)
-- ------------------------------------------------------------
CREATE OR ALTER TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly
ON dbo.AUDIT_LOGS
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 50010, 'AUDIT_LOGS bersifat append-only.', 1;
END;
GO

ENABLE TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly ON dbo.AUDIT_LOGS;
GO

-- ------------------------------------------------------------
-- 4. Permission akun aplikasi: hanya INSERT dan SELECT
--    DENY mengalahkan izin dari role db_datawriter.
-- ------------------------------------------------------------
IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'tugas2_praktikum_rsi')
BEGIN
    GRANT SELECT, INSERT ON dbo.AUDIT_LOGS TO tugas2_praktikum_rsi;
    DENY UPDATE, DELETE ON dbo.AUDIT_LOGS TO tugas2_praktikum_rsi;
END
GO

IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'tugas2_user')
BEGIN
    GRANT SELECT, INSERT ON dbo.AUDIT_LOGS TO tugas2_user;
    DENY UPDATE, DELETE ON dbo.AUDIT_LOGS TO tugas2_user;
END
GO

-- Cek Hasil
SELECT name AS index_name
FROM sys.indexes
WHERE object_id = OBJECT_ID(N'dbo.AUDIT_LOGS') AND name LIKE N'IX_AUDIT_LOGS%';

SELECT name AS trigger_name, is_disabled
FROM sys.triggers
WHERE parent_id = OBJECT_ID(N'dbo.AUDIT_LOGS');

SELECT pr.name AS principal, pe.permission_name, pe.state_desc
FROM sys.database_permissions pe
JOIN sys.database_principals pr ON pr.principal_id = pe.grantee_principal_id
WHERE pe.major_id = OBJECT_ID(N'dbo.AUDIT_LOGS')
ORDER BY pr.name, pe.permission_name;
GO

PRINT 'AUDIT_LOGS siap: append-only, index, dan permission sudah dipasang.';
GO