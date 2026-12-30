# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Lumbung adalah PWA keuangan keluarga: SPA React 19 + TypeScript + Vite + Tailwind v4 yang bicara langsung ke Supabase (tidak ada server aplikasi sendiri), di-deploy ke Cloudflare Workers sebagai aset statis. Daftar fitur, setup, dan alasan teknis per fitur ada di `README.md` (bagian "Fitur" dan "Catatan teknis"); baca bagian yang relevan sebelum mengubah sebuah fitur.

## Perintah

```bash
pnpm dev         # http://localhost:5173
pnpm build       # typecheck (tsc -b) + bundle + service worker
pnpm exec tsc -b # typecheck saja, jauh lebih cepat dari build
pnpm lint        # oxlint; 3 peringatan only-export-components di components/ui sudah ada dari awal
pnpm guide:pdf   # buat ulang PDF panduan (butuh Chrome/Edge)
pnpm pwa:icons   # buat ulang ikon PWA dari logo SVG
```

Tidak ada test runner. Verifikasi memakai typecheck dan lint. Untuk perubahan berisiko, tulis skrip sekali pakai di folder scratchpad, bukan di repo:

- **SQL:** jalankan semua file `supabase/migrations/` di PGlite dengan tiruan skema `auth` dan `storage` serta role `anon` dan `authenticated`.
- **Halaman:** jalankan Vite dengan `VITE_SUPABASE_URL` diarahkan ke server tiruan. `.env` lokal menunjuk ke Supabase asli milik user, jadi jangan menguji tulis atau hapus data lewat situ.

## Aturan kerja

- **Bahasa:** semua kode berbahasa Inggris (file, variabel, komentar, tabel/kolom/enum). Hanya teks yang dilihat pengguna, termasuk pesan galat dari fungsi database dan URL halaman (`/belanja`, `/tagihan`), yang berbahasa Indonesia.
- **Migrasi dijalankan manual oleh user** lewat SQL Editor Supabase. Selalu buat file baru di `supabase/migrations/`, jangan mengubah yang lama, dan ingatkan user untuk menjalankannya sebelum deploy.
- **Push ke `main` langsung ter-deploy ke produksi.** Commit dan push hanya saat diminta, dengan identitas git lokal repo ini (jangan pakai atau ubah identitas global).
- `.claude/`, `.agents/`, `skills-lock.json`, dan `anti-slop/` sengaja di-ignore; jangan di-commit.
- **Tampilan dicek sendiri oleh user:** jangan mengambil screenshot untuk verifikasi.
- **Antislop:** untuk project ini user sudah memilih mode *during*, jadi jangan tanyakan modenya lagi.
- Fitur "isi data contoh" dan kolom "biaya admin" di transfer sudah ditolak user; jangan diusulkan lagi.

## Arsitektur

### Alur data

`pages/` memakai hook di `hooks/use-<entitas>.ts`, dan hook itulah yang memanggil Supabase lewat TanStack Query. Halaman CRUD umumnya menyimpan state sheet lalu merender form di `ResponsiveSheet` (bottom sheet di HP, modal di desktop) dengan `key` baru setiap dibuka agar isian selalu segar. Form transaksi hanya satu dan global, dibuka lewat `useTransactionForm()`.

- Kolom `bigint` bisa datang sebagai string, jadi hook mengubahnya dengan `Number(...)`.
- Saldo dompet dihitung oleh view `wallet_balances`. Setiap mutasi yang menggerakkan uang harus meng-invalidate `["wallets"]`.
- Supabase membatasi 1.000 baris per permintaan; pakai `fetchAllPages` bila totalnya harus lengkap.
- `useTransactionSearch` hanya memuat 500 baris terbaru (`SEARCH_LIMIT`). Untuk tampilan yang totalnya harus lengkap, isi argumen `complete` dengan `true` (contoh: tampilan Kalender).
- Galat ditampilkan lewat `errorMessage()` di `lib/error.ts`. Fungsi SQL yang pesannya ditujukan ke pengguna harus memakai `hint = 'user_message'`; tanpa itu pesannya bisa diganti teks umum.
- `PeriodPanel` di Beranda juga dipakai contoh di landing page (`components/landing/hero-demo.tsx`), jadi perubahannya bisa ikut mengubah landing page.

### Keluarga dan keamanan

Kolom `user_id` di tabel data **bukan** id login, melainkan id akun keluarga (id login pemiliknya). `household_id()` memetakan login ke keluarganya dan dipakai sebagai default kolom serta di semua kebijakan RLS. Antartabel memakai foreign key komposit `(id, user_id)` agar tidak bisa merujuk data keluarga lain. View memakai `security_invoker`.

"Dicatat oleh" adalah profil di tabel `members`, terpisah dari login. Profil perangkat dikirim lewat header `x-lumbung-member` dan dibaca trigger `log_activity`; login yang diikat ke satu profil mengabaikan header itu.

### Nominal, tanggal, periode

- Nominal selalu bilangan bulat Rupiah.
- Tanggal adalah string `YYYY-MM-DD`. "Hari ini" berarti WIB: pakai `todayWib()` dan pembantu lain di `lib/format.ts`, bukan `new Date()` langsung.
- Komponen yang terus menampilkan "hari ini" memakai hook `useToday()` agar tanggalnya berganti sendiri saat lewat tengah malam; `todayWib()` untuk perhitungan sekali jalan.
- "Bulan" berarti periode yang dimulai pada tanggal pilihan user (1 sampai 28), dihitung oleh `getPeriod()` di `lib/period.ts`.
- Tanggal gajian dianggap sama dengan hari pertama periode; tidak ada pengaturan terpisah.

### Transaksi yang berkelompok

- **Split:** beberapa baris transaksi biasa dengan `split_id` yang sama, disimpan bersamaan lewat RPC `save_transaction_group`.
- **Cicilan:** satu `loans` memiliki satu `recurring_transactions`. Trigger menghitung ulang jatuh temponya dari jumlah transaksi ber-`loan_id`.
- **Daftar belanja:** `transactions.shopping_list_id` menautkan pengeluaran ke daftarnya. Total dibayar selalu dijumlah dari transaksi, tidak disimpan di daftar.
- **Tagihan rutin:** tidak pernah tercatat otomatis; user menekan Catat, yang memanggil `record_recurring_transaction`.

### Offline

Hanya transaksi baru yang bisa dibuat saat offline. Transaksi itu masuk antrean IndexedDB (`lib/outbox.ts`) dengan id yang sudah ditentukan di perangkat, sehingga pengiriman ulang tidak menggandakan data. Query yang perlu terbaca saat offline didaftarkan di `OFFLINE_KEYS` (`lib/query-client.ts`) dan disimpan ke localStorage. Salinan itu bisa tertinggal dari server selama `staleTime`, jadi data yang sering berubah perlu `refetchOnMount: "always"` (contoh: `use-shopping.ts`).

## Menambah tabel atau halaman

Bagian yang mudah terlewat karena tersebar di banyak file:

**Tabel baru**
1. Migrasi: `user_id` dengan default `household_id()`, trigger `set_updated_at`, RLS, `revoke` dari `anon`, dan `grant` ke `authenticated`.
2. Cadangan: tambahkan ke `TABLES` di `lib/backup.ts` **dan** ke `restore_backup`. Fungsi itu ditulis ulang utuh di migrasi baru; salin dari migrasi terakhir yang memuatnya. Cadangan lama tanpa tabel itu harus tetap bisa dipulihkan.
3. Log aktivitas: pasang trigger `log_activity` dan tambahkan teksnya di `lib/activity.ts`. Daftar belanja sengaja dikecualikan.
4. Jika tabelnya menggerakkan uang di dompet: perbarui `wallet_balances` dan `net_worth_history`.

**Halaman baru**
1. Rute di `App.tsx`, menu di `lib/navigation.ts`, dan judul di `components/layout/top-bar.tsx`.
2. Dokumentasi: `README.md` dan `docs/user-guide/user-guide.html`, lalu `pnpm guide:pdf`. Bila menambah bab, samakan nomor bab, daftar isi, dan `lib/user-guide.ts`.

## Desain

Tampilan di dalam aplikasi harus tenang dan profesional. Token warna ada di `src/index.css`; skala `emerald-*` di sana sudah diubah ke hijau tema.

- Tanpa latar grid, glow, efek kaca, animasi masuk, atau animasi berulang (kecuali indikator memuat).
- Kartu datar memakai utility `surface`. Bayangan hanya untuk lapisan mengambang.
- Panel saldo di Beranda adalah satu-satunya permukaan gelap. Nominal pengeluaran di daftar berwarna netral; hanya pemasukan yang berwarna.
- Tombol utama berbentuk pil, tombol teks lain `rounded-xl`. Font: Plus Jakarta Sans untuk judul, Inter untuk isi.
- Pengecualian yang memang diminta user: kartu dompet tetap bergaya kartu bank berwarna dengan ornamen lingkaran, dan landing page boleh memakai ornamen serta animasi scroll sekali jalan.

<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, code comments, or a pixel clone from a reference, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, UI, copy, or code comments: `antislop`: `.claude/skills/antislop/SKILL.md`
- UI / visual: `antislop-ui`: `.claude/skills/antislop-ui/SKILL.md`
- Copy & text: `antislop-copywriting`: `.claude/skills/antislop-copywriting/SKILL.md`
- People: `antislop-human`: `.claude/skills/antislop-human/SKILL.md`
- Mobile / responsive: `antislop-layoutmobile`: `.claude/skills/antislop-layoutmobile/SKILL.md`
- Code comments: `antislop-code`: `.claude/skills/antislop-code/SKILL.md`
- Pixel clone or measured design spec: `antislop-pixel`: `.claude/skills/antislop-pixel/SKILL.md`
Before starting UI, web, copy, or code comment work, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice. For a task with no UI, copy, interface, or comment surface, do not load or apply antislop and do not ask the mode question.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->
