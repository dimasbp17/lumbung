# Lumbung

Aplikasi pencatatan keuangan keluarga: pemasukan, pengeluaran, dompet, anggaran, tabungan, tagihan,
utang-piutang, dan laporan.
Satu akun dipakai bersama oleh suami dan istri; setiap transaksi mencatat siapa yang mencatatnya.

**Stack:** React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn/ui (Base UI) · TanStack Query · Supabase (Auth + PostgreSQL + Storage) · pnpm

---

## Menjalankan aplikasi

### 1. Pasang dependensi

```bash
pnpm install
```

### 2. Siapkan Supabase

Pilih salah satu:

**A. Project Supabase online (paling mudah)**

1. Buat project di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, lalu jalankan **semua** file di `supabase/migrations/` satu per satu,
   **urut berdasarkan nama file** (nama diawali tanggal). Setiap ada file migrasi baru,
   jalankan file itu saja.
   Migrasi Fase 3 (`20261211000000_phase3.sql`) juga membuat bucket Storage privat `receipts`
   untuk foto struk beserta aturan aksesnya. Migrasi Fase 4
   (`20261211010000_phase4_households.sql`) mengubah aturan akses semua tabel menjadi per akun
   keluarga; data lama tetap utuh dan setiap akun yang sudah ada otomatis menjadi pemilik
   keluarganya sendiri. Migrasi Fase 5 (`20261211020000_phase5_planning.sql`) menambah split
   transaksi, cicilan, aset, dan riwayat kekayaan bersih; transaksi lama yang dulu dicatat dari
   tagihan rutin otomatis ditautkan ke tagihannya. Migrasi `20261229000000_shopping_items.sql`
   menambah tabel daftar belanja; jalankan sebelum memakai versi ini, karena **Unduh cadangan**
   juga membaca tabel tersebut. `20261229010000_shopping_lists.sql` membagi daftar belanja menjadi
   beberapa daftar berjudul dan bertanggal; barang lama masuk ke daftar "Belanja" per tanggal dibuatnya.
   `20261229020000_shopping_transactions.sql` menautkan transaksi ke daftar belanja.

   > **Sudah pernah menjalankan migrasi lama (nama tabel berbahasa Indonesia)?**
   > Skema sudah diganti ke nama berbahasa Inggris dan **semua data aplikasi ikut terhapus**.
   > Jalankan berurutan di SQL Editor:
   > 1. `supabase/snippets/reset_old_schema.sql` — menghapus skema lama (akun login tetap ada)
   > 2. `supabase/migrations/20261125000000_initial_schema.sql`
   > 3. `supabase/snippets/fill_missing_defaults.sql` — menyiapkan profil, Dompet Tunai,
   >    kategori bawaan, dan pengaturan untuk akun yang sudah ada (aman dijalankan berulang;
   >    atau cukup daftar akun baru)
3. Di **Authentication → URL Configuration**, isi *Site URL* dengan `http://localhost:5173`
   dan tambahkan `http://localhost:5173/reset-password` ke *Redirect URLs*
   (dibutuhkan untuk konfirmasi email dan reset password).
4. Ambil URL project dan **publishable key** (`sb_publishable_...`) dari **Project Settings → API Keys**.

**B. Supabase lokal (butuh Docker)**

```bash
pnpm dlx supabase init      # sekali saja, membuat supabase/config.toml
pnpm dlx supabase start     # menjalankan Supabase + migrasi + seed.sql
```

URL dan key ditampilkan di output `supabase start`. Email konfirmasi/reset bisa dilihat
di Inbucket/Mailpit (`http://localhost:54324`).

### 3. Isi `.env`

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

> Nama lama `VITE_SUPABASE_ANON_KEY` tetap didukung. Setiap kali `.env` diubah,
> hentikan dan jalankan ulang `pnpm dev`.

`VITE_VAPID_PUBLIC_KEY` (opsional) mengaktifkan pengingat tagihan; lihat
[Pengingat tagihan](#pengingat-tagihan-push-notification). Tanpa variabel ini, kartu pengingat
tidak muncul di Pengaturan.

### 4. Jalankan

```bash
pnpm dev        # http://localhost:5173
pnpm build      # build produksi (typecheck + bundle)
pnpm lint
pnpm guide:pdf  # buat ulang buku panduan PDF (butuh Chrome/Edge terpasang)
pnpm pwa:icons  # buat ulang ikon PWA dari logo SVG
```

### Akun demo (Supabase lokal)

`seed.sql` membuat akun `demo@lumbung.test` / `lumbung123` yang masih kosong
(profil, Dompet Tunai, dan kategori bawaan sudah tersedia). Untuk Supabase online,
cukup daftar akun baru.

---

## Fitur

### ✅ Fase 1: MVP (selesai)

- **Akun & profil keluarga**
  - Daftar, masuk, dan lupa password (reset lewat email)
  - Akun baru otomatis mendapat profil *Suami* & *Istri*, dompet *Dompet Tunai*, dan kategori bawaan
  - Profil anggota bisa ditambah/diubah/dihapus (nama + warna avatar)
  - "Dicatat oleh" pada setiap transaksi; profil terakhir diingat per perangkat
  - Form transaksi: dompet dipilih lewat menu pilihan (tepat setelah nominal),
    default ke dompet terakhir yang dipakai di perangkat
  - Kalkulator di kolom nominal (tombol di layar: angka, 000, + − ×, hapus) untuk menjumlah
    beberapa belanja sekaligus; tombol "Pakai" memasukkan totalnya
  - Data tiap akun terisolasi dengan Row Level Security
- **Dompet**: Tunai, Rekening Bank, E-Wallet, Lainnya — nama, ikon, warna, saldo awal;
  saldo dihitung otomatis; transfer antar dompet tidak dihitung sebagai pemasukan/pengeluaran
  - **Cocokkan saldo**: isi saldo sebenarnya, selisihnya dicatat sebagai penyesuaian saldo
    (tabel `balance_adjustments`, fungsi `reconcile_wallet_balance`). Penyesuaian hanya mengubah
    saldo dompet, tidak masuk pemasukan, pengeluaran, anggaran, atau grafik
- **Transaksi**: pemasukan, pengeluaran, transfer; tambah/ubah/hapus (dengan konfirmasi);
  tampilan **Kategori** (per hari, lalu per kategori; ketuk untuk riwayat kategori itu),
  **Daftar** (semua transaksi per tanggal dengan total harian), atau **Kalender** (total
  pengeluaran di tiap tanggal, makin besar makin pekat; ketuk tanggal untuk transaksinya).
  Kalender selalu menampilkan satu periode dan memuat semua barisnya; navigasi per periode;
  tombol tambah selalu terlihat (tombol tengah bilah bawah di HP, tombol di sidebar di desktop)
- **Kategori**: 14 kategori pengeluaran & 5 kategori pemasukan bawaan; bisa ditambah, diubah
  (nama, ikon, warna), dan dinonaktifkan
- **Landing page** (`/`): contoh interaktif (catat belanja, sisa periode berubah) dan fitur dalam urutan satu periode; tombolnya berubah menjadi "Buka Beranda" jika sudah masuk
- **Top bar**: judul halaman di kiri (salam dan tanggal di Beranda); menu profil di kanan (ganti profil perangkat, Pengaturan, Halaman depan, Keluar)
- **Beranda** (`/beranda`): dasbor dengan total saldo dan dompet terbesar, sisa periode ini dengan
  bilah pemakaian dan penanda hari ini, hitungan mundur ke gajian (awal periode berikutnya), pemasukan dan pengeluaran (dibanding periode lalu sampai hari yang
  sama), 6 transaksi terakhir, grafik pengeluaran berjalan vs periode lalu, total
  pengeluaran per bulan (6 periode terakhir beserta rata-ratanya), dan pengeluaran per kategori
- **Pengaturan**: format `Rp 1.500.000`, tanggal awal periode bulanan (1–28, misal tanggal gajian),
  mode terang/gelap/ikuti HP

### ✅ Fase 2: Pengelolaan lanjutan (selesai)

- **Anggaran** (`/anggaran`): batas belanja per kategori pengeluaran, berlaku setiap periode;
  progres terpakai/sisa, tanda "Hampir habis" (≥ 80%) dan "Terlampaui"; ringkasan di Beranda;
  "dipesan tagihan": tagihan rutin yang belum dibayar di periode ini mengurangi "sisa aman"
  (segmen bergaris), dengan tanda "Kurang untuk tagihan"
- **Tujuan tabungan** (`/tabungan`): target dana & tanggal, setoran/penarikan dengan riwayat,
  saran nominal per bulan; setoran bisa diambil dari dompet (saldo dompet ikut menyesuaikan)
- **Tagihan rutin & transaksi berulang** (`/tagihan`): mingguan/bulanan/tahunan (setiap N),
  tanggal berakhir opsional; dikelompokkan jatuh tempo / 7 hari / akan datang; tombol **Catat**
  (nominal bisa disesuaikan) dan **Lewati**; tagihan terdekat tampil di Beranda.
  Tagihan tidak tercatat otomatis — pengguna yang menekan "Catat".
- **Utang-piutang** (`/utang`): utang (kami meminjam) dan piutang (kami meminjamkan), jatuh tempo,
  cicilan pembayaran sampai lunas; bisa dikaitkan ke dompet
- **Pencarian & filter transaksi**: cari catatan/nama kategori; filter jenis, kategori, dompet,
  pencatat, dan waktu (per periode, semua waktu, atau rentang tanggal)
- Menu **Lainnya** (`/lainnya`) di HP untuk fitur yang tidak muat di bilah bawah

### ✅ PWA

- Bisa dipasang sebagai aplikasi (manifest, ikon, layar penuh); tombol **Pasang aplikasi** di
  Pengaturan, petunjuk khusus iPhone
- Service worker (`vite-plugin-pwa`) menyimpan file aplikasi sehingga terbuka cepat dan tetap
  bisa dibuka saat offline; data Supabase tidak di-cache (selalu terbaru)
- Versi baru tidak memuat ulang otomatis — muncul pesan **Muat ulang** agar isian form tidak hilang
- Banner "Anda sedang offline"
- Ikon dibuat dari `public/images/logo-lumbung.svg` dengan `pnpm pwa:icons`

### ✅ Fase 3: Laporan & pelengkap (selesai)

- **Laporan** (`/laporan`): **Bulanan** (mengikuti periode bulanan) dengan perbandingan terhadap
  periode lalu dan grafik pengeluaran per hari; **Tahunan** (12 periode yang dimulai Januari–Desember)
  dengan grafik pemasukan & pengeluaran per bulan, tabel per bulan, dan rata-rata pengeluaran.
  Keduanya menampilkan rincian per kategori dan per pencatat
- **Ekspor** dari halaman Laporan: **PDF** (laporan siap cetak), **Excel** (lembar Ringkasan,
  Per kategori, Per bulan, Transaksi), **CSV** (daftar transaksi). Dibuat di perangkat; library PDF
  baru dimuat saat dipakai
- **Foto struk**: lampirkan foto di form transaksi (kamera atau galeri). Foto diperkecil di perangkat
  (sisi terpanjang 1600 px, JPEG) lalu disimpan di bucket privat `receipts`; transaksi berfoto
  bertanda klip kertas
- **Kunci PIN** (Pengaturan): PIN 6 angka per perangkat, diminta saat aplikasi dibuka dan setelah
  ditinggal ≥ 1 menit. Hanya hash PBKDF2 yang disimpan. Salah 5 kali atau "Lupa PIN" → keluar dan
  masuk lagi dengan email & kata sandi (PIN ikut terhapus)
- **Log aktivitas** (`/aktivitas`): setiap tambah/ubah/hapus pada transaksi, dompet, kategori, profil,
  anggaran, tabungan, tagihan, utang, dan penyesuaian saldo tercatat otomatis lewat trigger database,
  lengkap dengan profil yang memakai perangkat saat itu dan rincian perubahannya
- **Cadangan data** (Pengaturan): unduh semua data ke satu file JSON; **Pulihkan dari file** mengganti
  seluruh data akun dengan isi cadangan dalam satu transaksi database (berhasil semua atau tidak
  berubah sama sekali). Bisa dipulihkan ke akun lain. Foto struk tidak ikut di dalam file

### ✅ Fase 4: Offline, login keluarga, pengingat (selesai)

- **Catat saat offline**: transaksi baru (termasuk foto struk) disimpan di perangkat (IndexedDB)
  bila tidak ada koneksi atau koneksi putus saat menyimpan, lalu dikirim otomatis saat online
  (saat aplikasi dibuka, saat koneksi kembali, dan tiap menit). Banner di bawah judul halaman
  menampilkan jumlah yang menunggu; daftarnya bisa dibuka, dikirim manual, atau dihapus. Transaksi
  yang ditolak server tidak dikirim ulang. Kategori, dompet, profil, dan pengaturan disimpan di
  perangkat agar form tetap bisa dibuka offline. Mengubah/menghapus tetap butuh koneksi
- **Login keluarga** (Pengaturan → Login keluarga): pemilik mengundang anggota lewat tautan
  `/gabung?kode=…` (berlaku 7 hari, sekali pakai). Anggota masuk dengan email sendiri ke data yang
  sama, bisa diikat ke satu profil sehingga "Dicatat oleh" dan log aktivitas mengikuti login, bukan
  pilihan perangkat. Pemilik bisa mengeluarkan login; anggota bisa keluar sendiri. Memulihkan
  cadangan hanya untuk pemilik
- **Pengingat tagihan** (Pengaturan → Pengingat tagihan): push notification setiap pagi ±07.00 WIB
  untuk tagihan rutin (selain pemasukan) yang jatuh tempo hari ini, besok, atau terlewat. Satu
  ringkasan per perangkat; ketuk untuk membuka Tagihan rutin. Di iPhone/iPad hanya setelah
  Lumbung dipasang ke layar utama (iOS 16.4+)

### ✅ Fase 5: Perencanaan (selesai)

- **Split transaksi**: satu belanja bisa dibagi ke beberapa kategori (tombol **Bagi ke beberapa
  kategori** di form, maksimal 10 bagian). Jumlah semua bagian harus sama dengan nominal. Setiap
  bagian dihitung di anggaran dan laporan sesuai kategorinya; di daftar transaksi tampil sebagai
  satu baris. Bisa dicatat offline, dan bisa dikembalikan menjadi satu kategori
- **Cicilan** (`/cicilan`): KPR, kendaraan, kartu kredit, paylater, pinjaman. Isi cicilan per bulan,
  tenor, tanggal cicilan ke-1, dan berapa kali sudah dibayar sebelum dicatat. Tagihannya dibuat
  otomatis (muncul di Tagihan rutin, Tagihan terdekat, dan pengingat push). **Bayar cicilan ke-N**
  mencatat pengeluaran dari dompet yang dipilih; menghapus pembayaran membuat cicilan itu kembali
  belum dibayar. Menampilkan sisa, progres, dan bulan lunas
- **Kekayaan bersih** (`/kekayaan`): saldo dompet + tabungan + aset lain + piutang − utang − sisa
  cicilan. Aset (emas, reksa dana, saham, deposito, properti, kendaraan) dicatat dengan riwayat
  nilai; **Perbarui nilai** menambah nilai baru tanpa menghapus yang lama. Grafik 12 bulan terakhir
  dan perubahan dari akhir bulan lalu
- **Proyeksi arus kas** (`/proyeksi`): perkiraan saldo semua dompet sampai akhir periode, 30 hari,
  atau 90 hari, dari tagihan rutin, cicilan, pemasukan rutin, dan rata-rata belanja harian 90 hari
  terakhir (di luar tagihan dan cicilan). Memberi peringatan bila saldo diperkirakan minus beserta
  saran pengurangan belanja per hari; angka belanja harian bisa diubah untuk mencoba skenario.
  Ringkasannya tampil di Beranda

### ✅ Daftar belanja

- **Daftar belanja** (`/belanja`): beberapa daftar, masing-masing dengan judul dan tanggal, dipakai bersama
  sekeluarga; satu tanggal bisa punya beberapa daftar. Urutannya hari ini, yang akan datang, lalu yang
  sudah lewat. Buka sebuah daftar (`/belanja/:id`) untuk menambah barang dengan mengetik namanya; jumlah dan total harga opsional lewat tombol ubah. Barang yang dicentang tercoret dan tetap
  di tempatnya. **Hapus yang sudah dibeli** membersihkan semua yang tercoret di daftar itu
- **Bagikan** mengirim tautan satu daftar lewat WhatsApp atau **Salin tautan**. Hanya login dari
  keluarga yang sama yang melihat daftarnya; yang belum masuk diminta login lalu langsung diarahkan ke sana
- **Catat total belanja** membuka form transaksi yang sudah terisi (total, tanggal, judul) dan menautkan
  hasilnya ke daftar lewat `transactions.shopping_list_id`. Total dibayar dibaca langsung dari transaksi,
  jadi mengubah atau menghapusnya di `/transaksi` langsung terlihat. Menghapus daftar tidak menghapus transaksinya
- Mencentang barang tidak mengubah saldo dompet, anggaran, atau laporan, dan tidak masuk log aktivitas
  (agar perubahan keuangan tidak tenggelam oleh centangan). Ikut di dalam cadangan data
- Daftar yang terakhir dimuat tetap bisa dibaca saat offline; menambah, mengubah, dan mencentang butuh koneksi

---

## Catatan teknis

- **Nominal** disimpan sebagai `bigint` (Rupiah, tanpa desimal) dan wajib `> 0`.
- **Tanggal** transaksi bertipe `date`; "hari ini" dihitung dalam zona **Asia/Jakarta (WIB)**.
- **Keamanan data:** semua tabel memakai RLS `user_id = household_id()`. Kolom `user_id` berisi id
  akun keluarga, yaitu id login pemiliknya; `household_id()` memetakan login yang sedang masuk ke
  keluarganya lewat tabel `household_members` (login yang belum bergabung = keluarganya sendiri).
  Undangan, bergabung, keluar, dan mengeluarkan login hanya lewat fungsi database. Foreign key komposit
  `(id, user_id)` memastikan transaksi tidak bisa merujuk dompet/kategori/profil milik akun lain.
  View `wallet_balances` memakai `security_invoker` sehingga RLS tetap berlaku.
- **Saldo dompet** = saldo awal + pemasukan − pengeluaran ± transfer − setoran tabungan
  (+ penarikan) + utang diterima − pembayaran utang − piutang diberikan + piutang diterima,
  tetapi hanya untuk catatan tabungan/utang yang memilih dompet, ditambah penyesuaian saldo.
- **Tagihan rutin**: jadwal berikutnya dihitung dari tanggal acuan (`start_date`) agar tanggal
  akhir bulan tidak bergeser (31 Jan → 28 Feb → 31 Mar). Pencatatan memakai fungsi
  `record_recurring_transaction` sehingga transaksi dan jadwal berikutnya tersimpan bersamaan.
- **Log aktivitas**: trigger `log_activity` (security definer) menulis ke `activity_log`. Aplikasi
  mengirim profil perangkat lewat header `x-lumbung-member`; trigger hanya memakainya jika profil itu
  milik akun yang sama, dan menyalin namanya agar log tetap terbaca setelah profil diubah/dihapus.
  Login yang diikat ke profil selalu tercatat sebagai profil itu (header diabaikan); kolom
  `actor_id` menyimpan login yang melakukan perubahan.
  Perubahan berantai (cascade, `set null`) dan pemulihan cadangan tidak dicatat per baris.
- **Pulihkan cadangan**: fungsi `restore_backup` (security invoker, RLS tetap berlaku) memberi id baru
  untuk setiap baris, sehingga cadangan bisa dipulihkan ke akun lain tanpa bentrok.
- **Transaksi offline** sudah punya id sejak dibuat di perangkat. Bila kiriman pertama sebenarnya
  sampai tetapi jawabannya hilang, kiriman ulang ditolak sebagai duplikat (`23505`) dan dianggap
  terkirim, jadi tidak ada transaksi ganda. Antrean disimpan per login; login lain di perangkat
  yang sama tidak mengirimnya. Saat offline dengan token kedaluwarsa, sesi yang tersimpan tetap
  dipakai sampai bisa diperbarui.
- **Split transaksi**: setiap bagian adalah baris transaksi biasa dengan `split_id` yang sama, jadi
  saldo, anggaran, dan laporan tidak perlu logika khusus. Simpan, ubah, dan kembali ke satu kategori
  lewat fungsi `save_transaction_group` dalam satu permintaan; mengirim ulang permintaan yang sama
  tidak menggandakan data (dipakai juga oleh antrean offline).
- **Cicilan**: `save_loan` menyimpan cicilan beserta satu tagihan rutin (`recurring_transactions.loan_id`).
  Pembayaran adalah transaksi pengeluaran dengan `loan_id`; trigger `transactions_sync_loan`
  menghitung ulang jatuh tempo berikutnya dari jumlah pembayaran setiap kali transaksi ditambah,
  dihapus, atau dipindah. Tagihan cicilan tidak bisa dilewati.
- **Kekayaan bersih**: fungsi `net_worth_history` menghitung posisi akhir setiap bulan dari catatan
  bertanggal sampai hari itu (nilai aset = nilai terakhir sampai tanggal itu; cicilan dihitung sejak
  satu bulan sebelum cicilan ke-1).
- **Proyeksi arus kas** dihitung di perangkat (`src/lib/projection.ts`). Transaksi yang dicatat dari
  tagihan menyimpan `recurring_id`, sehingga tidak ikut dihitung dua kali di rata-rata belanja harian.
  Transfer antar dompet tidak dihitung karena total saldo tetap.
- **Laporan & ekspor** mengambil transaksi per 1.000 baris sampai habis (`fetchAllPages`), karena
  Supabase membatasi 1.000 baris per permintaan.
- **Validasi ganda:** di form (pesan berbahasa Indonesia) dan di database (check constraint +
  trigger yang memastikan jenis kategori cocok dengan jenis transaksi).
- **Bahasa:** semua kode (nama file, komponen, variabel, tabel/kolom/enum database, komentar)
  berbahasa Inggris. Hanya teks yang tampil ke pengguna (label, tombol, pesan galat, nama
  kategori bawaan) dan URL halaman (`/beranda`, `/transaksi`, `/dompet`, `/pengaturan`, `/masuk`, …)
  yang berbahasa Indonesia.

## Deploy ke Cloudflare (Workers)

Konfigurasi ada di `wrangler.jsonc`: hasil build `dist/` disajikan sebagai static assets dengan
`not_found_handling = "single-page-application"` (agar `/beranda`, `/transaksi`, … bisa dibuka
langsung) dan URL `workers.dev` aktif.

1. Push repo ke GitHub, lalu di Cloudflare: **Workers & Pages → Create → Import a repository**.
2. Pengaturan build:
   - *Build command*: `pnpm build`
   - *Deploy command*: `npx wrangler deploy`
   - Versi Node diambil dari `.node-version` (22). pnpm terdeteksi otomatis dari `pnpm-lock.yaml`.
3. **Variables** (Settings → Build → Variables and secrets, yaitu variabel saat *build*):
   `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`. Setelah mengubahnya, jalankan ulang
   deploy karena nilainya dibaca saat build.
4. Di **Supabase → Authentication → URL Configuration**: isi *Site URL* dengan URL produksi
   (misal `https://lumbung.<subdomain>.workers.dev`), lalu tambahkan `https://<domain>/reset-password`
   ke *Redirect URLs*.

Catatan:
- Halaman 404 ditangani oleh rute aplikasi (`src/pages/not-found.tsx`); jangan menambahkan `404.html`.
- Header cache & keamanan diatur di `public/_headers` (didukung Workers static assets).
- Jika memakai **Cloudflare Pages** alih-alih Workers, `wrangler.jsonc` tidak dipakai dan routing SPA
  aktif otomatis selama tidak ada `404.html`.

## Pengingat tagihan (push notification)

Butuh pasangan kunci VAPID, edge function `bill-reminders`, dan jadwal harian di database.

1. Buat kunci: `npx web-push generate-vapid-keys`.
2. Isi `VITE_VAPID_PUBLIC_KEY` dengan *Public Key* di `.env` dan di variabel build Cloudflare,
   lalu build/deploy ulang.
3. Simpan secret edge function lalu deploy (Supabase CLI):
   ```bash
   pnpm dlx supabase login
   pnpm dlx supabase link --project-ref <project-ref>
   pnpm dlx supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> \
     VAPID_SUBJECT=mailto:<email-anda> CRON_SECRET=<string-acak-panjang>
   pnpm dlx supabase functions deploy bill-reminders --no-verify-jwt
   ```
   `--no-verify-jwt` karena fungsi dipanggil oleh cron dengan `CRON_SECRET`, bukan oleh login.
4. Aktifkan ekstensi **pg_cron** dan **pg_net** (Database → Extensions), lalu jalankan
   `supabase/snippets/bill_reminders_cron.sql` di SQL Editor setelah mengganti `<project-ref>` dan
   `<cron-secret>`. Jadwalnya 00.00 UTC = 07.00 WIB. Untuk mencoba langsung, jalankan hanya
   perintah `select net.http_post(...)` di dalamnya.

Langganan yang sudah tidak berlaku (aplikasi dihapus, izin dicabut) dihapus otomatis saat pengiriman.
Saat keluar dari akun, langganan perangkat itu ikut dihapus.

## Buku panduan pengguna

Sumber panduan ada di `docs/user-guide/user-guide.html` (bahasa Indonesia). Setelah mengubahnya,
jalankan `pnpm guide:pdf` untuk membuat ulang `public/downloads/panduan-lumbung.pdf`.
PDF ini bisa diunduh dari landing page dan halaman Pengaturan. **Perbarui panduan setiap ada
fitur baru atau perubahan cara pakai.**

## Struktur folder

```
docs/user-guide/        sumber HTML buku panduan (dicetak ke PDF oleh scripts/build-user-guide.mjs)
public/downloads/       PDF panduan yang bisa diunduh pengguna
public/push-sw.js       penanganan push di service worker (dimuat lewat workbox.importScripts)
supabase/
  migrations/           skema, RLS, trigger akun baru (jalankan urut nama file)
  seed.sql              akun demo kosong untuk Supabase lokal
  functions/            edge function bill-reminders (pengingat tagihan)
  snippets/             skrip SQL sekali pakai (reset skema lama, jadwal cron pengingat)
src/
  components/
    ui/                 komponen shadcn
    common/             AmountInput, IconBadge, MemberAvatar, ColorPicker, IconPicker,
                        ConfirmDelete, ResponsiveSheet, Field,
                        status (Loading, EmptyState, ErrorMessage)
    transactions/       TransactionForm, TransactionCard, TransactionList, TransactionFilters,
                        CategoryPicker, WalletPicker, MemberPicker, TransactionAmount, SplitEditor
    reports/            grafik, ringkasan, dan dialog ekspor laporan
    pin/                layar kunci, input PIN, kartu pengaturan PIN
    settings/           kartu login keluarga, pengingat tagihan, cadangan data
    loans/              form dan detail cicilan
    assets/             form, detail, dan pembaruan nilai aset
    shopping/           form tambah, baris, ubah, dan ringkasan daftar belanja
    planning/           grafik kekayaan bersih dan proyeksi arus kas
    pwa/                kartu pasang aplikasi, banner offline & antrean, prompt pembaruan
    budgets/ savings/ recurring/ debts/
    wallets/ categories/ members/ home/ period/ layout/
  hooks/                akses data per entitas (TanStack Query + Supabase)
  lib/                  supabase client, format Rupiah & tanggal, periode, ikon, pesan error,
                        kunci localStorage, laporan, ekspor (CSV/Excel/PDF), cadangan, PIN,
                        foto struk, teks log aktivitas, antrean offline, push, undangan,
                        proyeksi arus kas
  pages/                landing, home, transactions, budgets, savings, shopping, recurring, loans, debts,
                        projection, reports, net-worth, activity,
                        more, wallets, settings, categories, join, auth/*
  providers/            auth, tema, form transaksi global
  types/                tipe entitas
```
