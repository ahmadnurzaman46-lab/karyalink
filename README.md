# KaryaLink — Open-Source Digital Asset Storefront & Website Builder

**KaryaLink** adalah aplikasi website pembuat etalase aset digital *open source* (alternatif mandiri untuk **Lynk.id / Gumroad / Itch.io**) yang dirancang ringan, tanpa ketergantungan backend berbayar, dan langsung siap ditayangkan di **GitHub Pages**.

---

## Fitur Utama (v5 — Database, Storage, Integrasi & Anti-Hijack)

- **Database Otomatis (IndexedDB + Sinkronisasi Cloud Supabase PostgreSQL)**
  - **IndexedDB Lokal (`KaryaLinkDB_v5`)**: Aktif otomatis tanpa konfigurasi untuk menyimpan edit nomor E-Wallet, katalog aset, pesanan, file unggahan biner, serta **Snapshot Rollback Anti-Bug**.
  - **Supabase Cloud Sync (Open Source, 500 MB DB + 1 GB Storage Gratis)**: Termasuk file [database/supabase_schema.sql](./database/supabase_schema.sql) lengkap dengan **Row Level Security (RLS)** sehingga pengunjung hanya bisa membaca etalase & mengirim pesanan, sementara hanya Pemilik terautentikasi yang dapat mengubah nomor E-Wallet atau menyetujui transaksi.
- **Penyimpanan File Gratis Berkapasitas Besar**
  - Built-in **IndexedDB Binary Blob Storage** + rekomendasi & integrasi untuk **Cloudflare R2 (10 GB gratis, 0 biaya egress)**, **Backblaze B2 (10 GB gratis)**, **Supabase Storage (1 GB gratis)**, dan **GitHub Releases (2 GB/file gratis)**.
- **Integrasi Aplikasi Lain (Webhooks Otomatis)**
  - Hubungkan notifikasi pesanan & unggahan file ke **Discord Webhook**, **Telegram Bot**, **Google Sheets (Apps Script siap salin)**, dan **WhatsApp Konfirmasi Pesanan**.
- **Pengamanan Login Admin Anti-Pembajakan (PBKDF2 + Demo Sandbox)**
  - **Tanpa Password Terlihat**: Tidak ada petunjuk sandi, tidak ada teks sandi default, dan tidak ada tombol tampilkan sandi.
  - **Pengunjung Hanya Bisa Mode Demo Sandbox**: Pengunjung bisa mencoba Studio secara terisolasi — perubahan tidak disimpan ke Database asli, dan tab **E-Wallet, DB & Cloud, serta Keamanan terkunci total**.
  - **Otorisasi Pemilik Ketat**: Aktivasi Pemilik 1x (terkunci permanen setelah aktif), hash **PBKDF2-SHA256 (100.000 iterasi + salt acak)**, **Kode Pemulihan (Recovery Code)** 1x unduh, dan **Brute-Force Lockout** (5x gagal → kunci 60 detik).
- **12 Format Aset Digital + Ikon Animasi Bergerak + Kotak/List + Auto-Responsive**
  - Mendukung Game HTML5, Android APK, Web App, Template Canva, Template Sheet, Slide PPTX, Teks/Prompt AI, Icon SVG, Dokumen PDF, Format Suara WAV/MP3, Template Web, dan Arsip ZIP — semuanya dengan ikon SVG animasi bergerak 60fps, pilihan preview **Kotak / List**, Editor Header Banner, Tool Unggah Multi-File, dan Bagian Komunitas.

---

## Teknologi Open Source (Zero Bloat)

Seluruh kode dibangun menggunakan standar web terbuka di bawah **Lisensi MIT**:

| Komponen | Teknologi / Pendekatan | Lisensi |
| --- | --- | --- |
| Inti & UI | Vanilla HTML5, CSS3 (Custom Properties), ES6 Modules | MIT / Open Web |
| Game & Audio | HTML5 Canvas 2D & Web Audio API Murni | Open Web Standard |
| QR Code Checkout | Pure-JS SVG QR Matrix Generator (`src/utils/qr.js`) | MIT |
| PDF Generator | Pure-JS PDF 1.4 Generator (`src/utils/pdf.js`) | MIT |
| Dev Server (Opsional) | Vite / Serve (`package.json`) | MIT |
| Hosting & CI/CD | GitHub Pages + GitHub Actions (`.github/workflows/deploy.yml`) | Gratis |

---

## Cara Menjalankan Secara Lokal

Karena KaryaLink menggunakan ES Modules standar, jalankan lewat server statis lokal mana saja:

```bash
# Opsi 1: Menggunakan Python (tanpa install apa pun)
python3 -m http.server 8080

# Opsi 2: Menggunakan Node.js (Vite)
npm run dev
```

Lalu buka `http://localhost:8080` (atau port yang tampil di terminal).

---

## Cara Menayangkan di GitHub Pages (Gratis)

1. Buat repositori baru di GitHub (contoh: `karya-link-store`).
2. Push isi folder proyek ini ke branch `main`:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: KaryaLink storefront"
   git branch -M main
   git remote add origin https://github.com/USERNAME/karya-link-store.git
   git push -u origin main
   ```
3. Buka menu **Settings → Pages** di repositori GitHub kamu.
4. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
5. Workflow `.github/workflows/deploy.yml` akan otomatis mempublikasikan websitemu ke `https://USERNAME.github.io/karya-link-store/`.

---

## Pengembangan Lanjutan (Opsional untuk Produksi)

- **Penghitung Pengunjung Lintas-Perangkat (Real-Time)**: Untuk GitHub Pages statis, kamu bisa menempelkan skrip *open source* seperti [GoatCounter](https://www.goatcounter.com/) atau [Umami](https://umami.is/) ke dalam `index.html`.
- **Verifikasi Pembayaran Otomatis**: Secara default, KaryaLink menggunakan pembayaran langsung ke dompet digital kreator (0% potongan platform). Jika ingin verifikasi otomatis berbasis webhook, sambungkan checkout dengan **PayPal JavaScript SDK**, **Midtrans Snap**, atau **Xendit Payment Links** melalui serverless worker gratis (Cloudflare Workers / Vercel Functions).

---

## Lisensi

Proyek ini dirilis dengan **Lisensi MIT** — lihat file [LICENSE](./LICENSE). Kontribusi dari komunitas sangat terbuka (lihat [CONTRIBUTING.md](./CONTRIBUTING.md)).
