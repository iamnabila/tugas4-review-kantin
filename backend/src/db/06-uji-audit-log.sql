-- ============================================================
-- Tugas 5 - Script pengujian AUDIT_LOGS (jalankan per blok di SSMS)
-- Error yang ada adalah bukti bahwa tabel audit bersifat append-only.
-- ============================================================

USE review_kantin;
GO

-- ------------------------------------------------------------
-- UJI 1. Catatan LOGIN / LOGOUT terbaru benar-benar ada di database
-- ------------------------------------------------------------
SELECT TOP 10
    a.id, a.user_id, u.name, a.action, a.target_table, a.target_id,
    a.metadata, a.created_at
FROM dbo.AUDIT_LOGS a
LEFT JOIN dbo.USERS u ON u.id = a.user_id
WHERE a.action IN (N'LOGIN', N'LOGOUT')
ORDER BY a.created_at DESC, a.id DESC;
GO

-- ------------------------------------------------------------
-- UJI 2. Trigger menolak UPDATE (dijalankan sebagai sa / admin SSMS)
-- Hasil yang diharapkan: Msg 50010 'AUDIT_LOGS bersifat append-only.'
-- ------------------------------------------------------------
UPDATE dbo.AUDIT_LOGS SET action = N'DIUBAH' WHERE id = 1;
GO

-- ------------------------------------------------------------
-- UJI 3. Trigger menolak DELETE (dijalankan sebagai sa / admin SSMS)
-- Hasil yang diharapkan: Msg 50010 'AUDIT_LOGS bersifat append-only.'
-- ------------------------------------------------------------
DELETE FROM dbo.AUDIT_LOGS WHERE id = 1;
GO

-- ------------------------------------------------------------
-- UJI 4. Permission akun aplikasi menolak UPDATE dan DELETE
-- Hasil yang diharapkan: Msg 229 'The UPDATE/DELETE permission was denied'
-- ------------------------------------------------------------
EXECUTE AS USER = N'tugas2_praktikum_rsi';
    SELECT USER_NAME() AS sedang_login_sebagai;
    BEGIN TRY
        UPDATE dbo.AUDIT_LOGS SET action = N'DIUBAH' WHERE id = 1;
    END TRY
    BEGIN CATCH
        SELECT 'UPDATE' AS perintah, ERROR_NUMBER() AS nomor_error, ERROR_MESSAGE() AS pesan;
    END CATCH;
    BEGIN TRY
        DELETE FROM dbo.AUDIT_LOGS WHERE id = 1;
    END TRY
    BEGIN CATCH
        SELECT 'DELETE' AS perintah, ERROR_NUMBER() AS nomor_error, ERROR_MESSAGE() AS pesan;
    END CATCH;
    -- SELECT tetap boleh
    SELECT COUNT(*) AS jumlah_audit_terbaca FROM dbo.AUDIT_LOGS;
REVERT;
GO

-- ------------------------------------------------------------
-- UJI 5. Data id = 1 masih utuh setelah semua percobaan di atas
-- ------------------------------------------------------------
SELECT id, action, target_table, target_id, metadata, created_at
FROM dbo.AUDIT_LOGS WHERE id = 1;
GO

-- ------------------------------------------------------------
-- UJI 6 (skenario gagal logout). Jalankan blok A, uji logout di
-- Postman, cek tabel, lalu jalankan blok B untuk memulihkan.
-- ------------------------------------------------------------
-- Blok A: matikan sementara izin INSERT akun aplikasi
-- DENY INSERT ON dbo.AUDIT_LOGS TO tugas2_praktikum_rsi;

-- Blok B: pulihkan izin INSERT
-- REVOKE INSERT ON dbo.AUDIT_LOGS TO tugas2_praktikum_rsi;
-- GRANT INSERT ON dbo.AUDIT_LOGS TO tugas2_praktikum_rsi;

-- ------------------------------------------------------------
-- UJI 7. Audit baseline menu, plus bonus warung dan review
-- ------------------------------------------------------------
SELECT TOP 20 id, user_id, action, target_table, target_id, created_at
FROM dbo.AUDIT_LOGS
WHERE action LIKE N'%[_]MENU' OR action LIKE N'%[_]STALL' OR action LIKE N'%[_]REVIEW'
ORDER BY created_at DESC, id DESC;
GO