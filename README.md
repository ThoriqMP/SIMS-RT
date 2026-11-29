# SIM-RT — Sistem Informasi Manajemen Sekretariat RT

Aplikasi web *full-stack* untuk digitalisasi administrasi tingkat Rukun Tetangga (RT) sesuai PRD v1.1 (Fase 1–3 lengkap).

## Stack Teknologi

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express, TypeScript, PostgreSQL (`pg` / Supabase) + fallback SQLite (`node:sqlite`), JWT, Bcryptjs, Multer + Supabase Storage
- **Dokumen & Ekspor:** PDFKit + QRCode (surat & laporan resmi bertanda tangan digital), ExcelJS (ekspor `.xlsx`)

## Fitur Utama (6 Modul)

1. **Manajemen Kependudukan & Autentikasi:** Login NIK/WhatsApp, RBAC 5 peran (`WARGA`, `SEKRETARIS`, `KETUA_RT`, `BENDAHARA`, `RW`), penyamaran NIK untuk privasi warga, manajemen KK/Warga, penyaringan Pra-Sejahtera (Bansos), pencatatan mutasi (Lahir, Mati, Pindah, Datang), dan Dasbor Demografi.
2. **Layanan Persuratan Digital (E-Surat):** Pengajuan mandiri warga, verifikasi & penomoran otomatis Sekretaris, persetujuan Ketua RT dengan penyematan *QR Code* unik (`qr_token`), unduh PDF resmi, serta halaman verifikasi publik `/verifikasi/:token`.
3. **Transparansi Keuangan & Iuran Kas:** Penerbitan tagihan bulanan otomatis per KK, unggah bukti bayar warga, verifikasi `Lunas` oleh Bendahara yang otomatis menambah saldo kas, pencatatan pengeluaran + nota, dan buku kas transparan.
4. **Inventaris & Peminjaman Aset:** Katalog aset RT beserta kondisi barang, pengajuan pinjam warga, serta pengurangan dan pengembalian `stok_tersedia` secara otomatis.
5. **Pengaduan & Tombol Darurat (*Panic Button*):** Tiket pengaduan warga beserta foto lokasi, pelacakan status (*Menunggu* $\rightarrow$ *Diproses* $\rightarrow$ *Selesai*), dan Tombol Darurat yang memicu banner peringatan aktif serta notifikasi WA ke seluruh pengurus.
6. **Pelaporan & Rekapitulasi (*Reporting*):** Otomatisasi laporan **LAMPID**, **LPJ Keuangan**, **Buku Agenda Surat**, dan **Rekap Aduan & Inventaris** dengan filter periode (Bulanan, Triwulan, Tahunan), pratinjau langsung, ekspor **PDF (+QR Code)** dan **Excel (.xlsx)**, serta publikasi ke warga.

## Cara Menjalankan

```bash
# 1. Jalankan backend API (port 4000) dan frontend Vite (port 5173) bersamaan
npm run dev

# 2. Bangun versi produksi
npm run build

# 3. Jalankan tes integrasi API
npm test
```

## Akun Demo (Kata Sandi: `simrt123`)

| Peran | No. WhatsApp | Nama |
| --- | --- | --- |
| Ketua RT | `081234567801` | H. Budi Santoso |
| Sekretaris RT | `081234567802` | Rina Marlina |
| Bendahara RT | `081234567803` | Ahmad Fauzi |
| Warga (Tetap) | `081234567804` | Dedi Kurniawan |
| Warga (Pra-Sejahtera) | `081234567805` | Siti Aminah |
| Pengurus RW | `081234567809` | Drs. Hendra Wijaya |

## Hosting / Deploy ke Vercel + Supabase

Proyek ini sudah dilengkapi [`vercel.json`](vercel.json) dan *serverless entrypoint* [`api/index.ts`](api/index.ts) dengan dukungan **Supabase PostgreSQL** dan **Supabase Storage** (dengan *fallback* otomatis ke SQLite lokal saat development).

1. **Siapkan Supabase:**
   - Buat proyek baru di [Supabase](https://supabase.com).
   - Buka **Connect → Connection String → Transaction Pooler** (port **6543**, paling cocok untuk Vercel Serverless) dan salin URL-nya (ganti `[YOUR-PASSWORD]` dengan password database Anda).
   - Buka **Storage → New bucket**, beri nama `simrt-uploads`, lalu centang **Public bucket** agar foto galeri, pengurus, aduan, dan bukti bayar dapat diakses.
   - Buka **Project Settings → API** untuk menyalin `Project URL` (`SUPABASE_URL`) dan `service_role` key (`SUPABASE_SERVICE_ROLE_KEY`).
2. **Import & Konfigurasi di Vercel:**
   - Import repositori GitHub di dashboard Vercel (Framework Preset: **Other** / otomatis membaca `vercel.json`).
   - Tambahkan *Environment Variables* di Vercel **Settings → Environment Variables**:
     - `DATABASE_URL`: Connection string **Transaction Pooler** (`port 6543`) dari Supabase.
     - `SUPABASE_URL`: URL proyek Supabase (`https://<project-ref>.supabase.co`).
     - `SUPABASE_SERVICE_ROLE_KEY`: Kunci `service_role` Supabase Storage (hanya dipakai di server, aman dari browser).
     - `SUPABASE_STORAGE_BUCKET`: `simrt-uploads` *(opsional, default `simrt-uploads`)*.
     - `JWT_SECRET`: string acak panjang untuk menandatangani token login.
     - `PUBLIC_APP_URL` *(opsional)*: URL domain Vercel Anda (misal `https://sims-rt.vercel.app`) untuk tautan QR Code pada PDF.
3. Klik **Deploy** — skema tabel dan data awal akan otomatis dibuat saat request pertama masuk.

> [!NOTE]
> Jika `DATABASE_URL` tidak diisi, aplikasi otomatis memakai SQLite (`/tmp/simrt.db` di Vercel atau `backend/data/simrt.db` di lokal). Untuk produksi permanen di Vercel, pastikan `DATABASE_URL`, `SUPABASE_URL`, dan `SUPABASE_SERVICE_ROLE_KEY` terisi.
