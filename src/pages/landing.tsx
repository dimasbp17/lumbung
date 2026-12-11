import type { CSSProperties } from "react"
import { Link } from "react-router"
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Download,
  HandCoins,
  PiggyBank,
  Repeat,
  Target,
  type LucideIcon,
} from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { RiceSprig, TerraceLines } from "@/components/landing/ornaments"
import { Reveal } from "@/components/landing/reveal"
import { MemberAvatar } from "@/components/common/member-avatar"
import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { useScrolled } from "@/hooks/use-scrolled"
import { formatRupiah } from "@/lib/format"
import { USER_GUIDE_CHAPTERS, USER_GUIDE_FILE_NAME, USER_GUIDE_URL } from "@/lib/user-guide"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-context"

interface Feature {
  icon: LucideIcon
  title: string
  description: string
}

const planning: Feature[] = [
  {
    icon: Target,
    title: "Anggaran",
    description: "Batas belanja per kategori setiap periode, lengkap dengan peringatan saat hampir habis.",
  },
  {
    icon: PiggyBank,
    title: "Tujuan tabungan",
    description: "Menabung untuk mudik, sekolah, atau umrah. Terlihat berapa yang perlu disisihkan tiap bulan.",
  },
  {
    icon: Repeat,
    title: "Tagihan rutin",
    description: "Listrik, SPP, dan cicilan muncul saat jatuh tempo. Catat dengan sekali ketuk.",
  },
  {
    icon: HandCoins,
    title: "Utang-piutang",
    description: "Catat pinjaman ke dan dari orang lain beserta cicilannya sampai lunas.",
  },
]

const extras = [
  { title: "Laporan & ekspor", description: "Laporan bulanan dan tahunan, ekspor ke PDF, Excel, atau CSV." },
  { title: "Foto struk", description: "Lampirkan foto struk belanja pada transaksi." },
  { title: "Log aktivitas", description: "Lihat siapa menambah, mengubah, atau menghapus catatan." },
  { title: "Kunci PIN", description: "Kunci aplikasi di HP dengan PIN 6 angka." },
  { title: "Cadangan data", description: "Unduh semua catatan ke satu file dan pulihkan kapan saja." },
  { title: "Login keluarga", description: "Pasangan masuk dengan email sendiri ke catatan yang sama." },
  { title: "Catat tanpa sinyal", description: "Transaksi tersimpan di HP dan terkirim saat online." },
  { title: "Pengingat tagihan", description: "Notifikasi pagi hari saat tagihan jatuh tempo." },
  { title: "Bagi ke beberapa kategori", description: "Satu struk belanja dibagi ke dapur, mandi, dan lainnya." },
  { title: "Cicilan", description: "KPR, kendaraan, dan paylater: sisa dan bulan lunasnya." },
  { title: "Proyeksi arus kas", description: "Perkiraan saldo sampai gajian, dengan peringatan bila kurang." },
  { title: "Kekayaan bersih", description: "Aset dikurangi utang dan cicilan, dari bulan ke bulan." },
]

/** The expense categories every new account starts with (see setup_new_account in the initial migration). */
const defaultExpenseCategories = [
  { icon: "utensils", color: "#f97316", name: "Makan & Minum" },
  { icon: "shopping-basket", color: "#84cc16", name: "Belanja Dapur" },
  { icon: "car", color: "#0ea5e9", name: "Transportasi" },
  { icon: "zap", color: "#eab308", name: "Listrik & Air" },
  { icon: "wifi", color: "#6366f1", name: "Internet & Pulsa" },
  { icon: "graduation-cap", color: "#8b5cf6", name: "Pendidikan" },
  { icon: "heart-pulse", color: "#ef4444", name: "Kesehatan" },
  { icon: "credit-card", color: "#64748b", name: "Cicilan" },
  { icon: "users", color: "#14b8a6", name: "Arisan" },
  { icon: "hand-heart", color: "#22c55e", name: "Zakat/Sedekah/Donasi" },
  { icon: "clapperboard", color: "#ec4899", name: "Hiburan" },
  { icon: "shirt", color: "#a855f7", name: "Pakaian" },
  { icon: "baby", color: "#f59e0b", name: "Kebutuhan Anak" },
  { icon: "package", color: "#78716c", name: "Lain-lain" },
]

const CURRENT_YEAR = new Date().getFullYear()

/** Illustrative rows for the app preview in the hero. */
const previewTransactions = [
  { icon: "shopping-basket", color: "#84cc16", name: "Belanja Dapur", note: "Pasar pagi", amount: 185_000, by: "Istri", byColor: "#db2777" },
  { icon: "zap", color: "#eab308", name: "Listrik & Air", note: "Token listrik", amount: 200_000, by: "Suami", byColor: "#2563eb" },
  { icon: "graduation-cap", color: "#8b5cf6", name: "Pendidikan", note: "SPP anak", amount: 350_000, by: "Istri", byColor: "#db2777" },
]

/** Illustrative wallets; together they add up to the total in the hero preview. */
const previewWallets = [
  { icon: "landmark", color: "#2563eb", name: "Rekening bank", balance: 9_800_000 },
  { icon: "smartphone", color: "#0891b2", name: "E-wallet", balance: 2_000_000 },
  { icon: "banknote", color: "#16a34a", name: "Dompet Tunai", balance: 650_000 },
]

const PAYDAY = 25
const calendarDays = [22, 23, 24, 25, 26, 27, 28]

function AppPreview() {
  return (
    <Reveal effect="right" delay={150} className="relative mx-auto w-full max-w-sm lg:mr-0">
      <div aria-hidden>
        {/* Chip: income */}
        <Reveal effect="pop" delay={650} className="absolute -top-5 -left-4 z-10 rounded-2xl bg-card p-3 pr-4 text-card-foreground shadow-elevated sm:-left-10">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-full bg-lime text-lime-foreground">
              <ArrowDownLeft className="size-4.5" strokeWidth={2.5} />
            </span>
            <span>
              <span className="block text-xs text-muted-foreground">Gaji masuk</span>
              <span className="block font-heading text-sm font-bold tabular-nums">+{formatRupiah(8_500_000)}</span>
            </span>
          </div>
        </Reveal>

        {/* Chip: budget */}
        <Reveal effect="pop" delay={850} className="group/chip absolute -right-3 bottom-24 z-10 w-44 rounded-2xl bg-card p-3 text-card-foreground shadow-elevated sm:-right-10">
          <p className="flex items-center justify-between text-xs">
            <span className="font-semibold">Anggaran dapur</span>
            <span className="text-muted-foreground tabular-nums">72%</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            {/* Fills up once the chip has popped in */}
            <div className="h-full w-[72%] origin-left scale-x-0 rounded-full bg-primary transition-transform delay-[1250ms] duration-1000 ease-out group-data-shown/chip:scale-x-100" />
          </div>
        </Reveal>

        {/* Balance card */}
        <div className="rounded-[1.75rem] bg-white/7 p-5 text-white ring-1 ring-white/12">
          <p className="text-sm text-white/70">Total saldo semua dompet</p>
          <p className="mt-1 font-heading text-3xl font-extrabold tracking-tight tabular-nums">
            {formatRupiah(12_450_000)}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1 text-xs text-white/70">
                <ArrowDownLeft className="size-3.5 text-lime" /> Pemasukan
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatRupiah(11_500_000)}</p>
            </div>
            <div className="rounded-2xl bg-white/8 p-3">
              <p className="flex items-center gap-1 text-xs text-white/70">
                <ArrowUpRight className="size-3.5" /> Pengeluaran
              </p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums">{formatRupiah(6_820_000)}</p>
            </div>
          </div>
        </div>

        {/* Transactions, each tagged with who recorded it */}
        <div className="mt-3 space-y-0.5 rounded-[1.75rem] bg-card p-2 text-card-foreground shadow-elevated">
          {previewTransactions.map((t) => (
            <div key={t.name} className="flex items-center gap-3 rounded-xl px-2.5 py-2.5">
              <IconBadge icon={t.icon} color={t.color} shape="square" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{t.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{t.note}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="text-sm font-semibold whitespace-nowrap text-red-600 tabular-nums dark:text-red-400">
                  −{formatRupiah(t.amount)}
                </span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MemberAvatar name={t.by} color={t.byColor} size="sm" className="size-4 text-[0.6rem]" />
                  {t.by}
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Reveal>
  )
}

/** The payday-based period, shown as a week strip with the start day picked. */
function PeriodPreview() {
  return (
    <Reveal effect="right" delay={120} className="group surface mx-auto w-full max-w-sm p-5 sm:p-6">
      <div aria-hidden>
        <p className="text-sm font-semibold">Awal periode: tanggal {PAYDAY}</p>
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {calendarDays.map((day) => (
            <span
              key={day}
              className={cn(
                "flex aspect-square items-center justify-center rounded-xl text-sm tabular-nums",
                day === PAYDAY
                  ? "bg-muted text-muted-foreground transition-colors delay-700 duration-500 group-data-shown:bg-primary group-data-shown:font-bold group-data-shown:text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {day}
            </span>
          ))}
        </div>
        <div className="mt-5 flex items-center justify-between gap-3 border-t pt-4 text-sm">
          <span className="text-muted-foreground">Periode berjalan</span>
          <span className="font-semibold tabular-nums">25 Nov – 24 Des 2026</span>
        </div>
      </div>
    </Reveal>
  )
}

/** Wallet balances plus a cash withdrawal moving money between two of them. */
function WalletPreview() {
  return (
    <Reveal effect="fade" className="surface mx-auto w-full max-w-sm p-2">
      <div aria-hidden>
        {previewWallets.map((w, i) => (
          <Reveal key={w.name} delay={150 + i * 110} className="flex items-center gap-3 px-3 py-3">
            <IconBadge icon={w.icon} color={w.color} shape="square" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold">{w.name}</span>
            <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{formatRupiah(w.balance)}</span>
          </Reveal>
        ))}
        <Reveal effect="left" delay={600} className="m-1 mt-2 flex items-center gap-3 rounded-2xl bg-secondary px-3 py-3 text-sm">
          <ArrowLeftRight className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Tarik tunai {formatRupiah(500_000)}</span>
            <span className="block text-xs text-muted-foreground">Rekening bank ke Dompet Tunai</span>
          </span>
        </Reveal>
      </div>
    </Reveal>
  )
}

/**
 * The guide as an object: an open contents page (real chapter titles) behind
 * a forest-green cover. It bleeds off the bottom of the card on purpose.
 */
function GuidePreview() {
  return (
    <div aria-hidden className="relative mx-auto h-56 w-52 shrink-0 @lg:mx-0">
      {/* Contents page */}
      <Reveal
        effect="rise"
        delay={250}
        className="absolute top-2 left-0 h-64 w-40 -rotate-6 rounded-xl bg-card p-4 text-card-foreground shadow-elevated"
      >
        <p className="text-[0.7rem] font-semibold tracking-wide text-muted-foreground">Daftar isi</p>
        <ol className="mt-2 space-y-1.5 text-[0.7rem] leading-tight">
          {USER_GUIDE_CHAPTERS.slice(0, 8).map((title, i) => (
            <li key={title} className="flex gap-2">
              <span className="w-4 shrink-0 text-right text-muted-foreground tabular-nums">{i + 1}</span>
              <span className="truncate">{title}</span>
            </li>
          ))}
        </ol>
      </Reveal>
      {/* Cover */}
      <Reveal
        effect="rise"
        delay={400}
        className="absolute top-6 right-0 flex h-60 w-36 rotate-6 flex-col overflow-hidden rounded-xl bg-ink p-4 text-ink-foreground shadow-elevated"
      >
        <TerraceLines className="absolute inset-0 size-full text-white/10" />
        <Logo className="relative size-8" />
        <p className="relative mt-auto text-xs text-lime">Panduan pengguna</p>
        <p className="relative font-heading text-xl font-extrabold tracking-tight">Lumbung</p>
        <span className="relative mt-3 h-1 w-10 rounded-full bg-lime" />
      </Reveal>
    </div>
  )
}

export function LandingPage() {
  const { session } = useAuth()
  const signedIn = Boolean(session)
  const scrolled = useScrolled()

  return (
    <div className="relative min-h-svh overflow-x-clip">
      {/* Header: blurred only once content scrolls under it, so the links stay readable */}
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div
          className={cn(
            "mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full pr-2 pl-3 transition-[background-color,box-shadow] duration-300 md:pl-4",
            scrolled ? "bg-card/80 shadow-soft ring-1 ring-foreground/5 backdrop-blur-xl" : "bg-transparent"
          )}
        >
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="size-8" />
            <span className="font-heading text-lg font-extrabold tracking-tight">Lumbung</span>
          </Link>
          <nav className="flex items-center gap-1.5">
            {signedIn ? (
              <Button nativeButton={false} render={<Link to="/beranda" />}>
                Buka Beranda
              </Button>
            ) : (
              <>
                <Button variant="ghost" nativeButton={false} render={<Link to="/masuk" />}>
                  Masuk
                </Button>
                <Button nativeButton={false} render={<Link to="/daftar" />}>
                  Daftar
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: a deep forest panel inset from the page edges */}
        <section className="px-3 pt-3">
          <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-ink text-ink-foreground md:rounded-[2.5rem]">
            {/* Ornaments: rice-terrace contours (the motif) and one soft glow behind the app preview */}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
              <div className="absolute -top-40 -right-32 size-[40rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--lime)_20%,transparent),transparent)]" />
              <TerraceLines className="absolute right-0 bottom-0 h-[75%] w-full text-white/[0.09] lg:w-[70%]" />
            </div>
            <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-16 md:px-8 md:pt-20 md:pb-24 lg:grid-cols-[1.1fr_1fr]">
              <div className="space-y-7 text-center lg:text-left">
                <Reveal as="div">
                  <h1 className="text-[2.6rem] leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
                    Catat keuangan keluarga,{" "}
                    <span className="relative inline-block text-lime">
                      bersama-sama.
                      <svg
                        aria-hidden
                        viewBox="0 0 300 12"
                        preserveAspectRatio="none"
                        className="absolute -bottom-2 left-0 h-3 w-full text-lime/60"
                      >
                        <path
                          d="M2 9 C 80 2, 200 2, 298 7"
                          pathLength={1}
                          className="draw-path"
                          style={{ "--reveal-delay": "650ms" } as CSSProperties}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </h1>
                </Reveal>
                <Reveal as="p" delay={120} className="mx-auto max-w-lg text-lg text-white/75 lg:mx-0">
                  Lumbung membantu suami dan istri mencatat pemasukan, pengeluaran, dan saldo setiap dompet di
                  satu tempat, supaya tahu ke mana uang keluarga pergi.
                </Reveal>
                <Reveal delay={240} className="flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                  {signedIn ? (
                    <Button variant="lime" size="lg" className="h-13 px-7 text-base" nativeButton={false} render={<Link to="/beranda" />}>
                      Buka Beranda
                    </Button>
                  ) : (
                    <>
                      <Button variant="lime" size="lg" className="h-13 px-7 text-base" nativeButton={false} render={<Link to="/daftar" />}>
                        Daftar akun keluarga
                      </Button>
                      <Button
                        size="lg"
                        variant="ghost"
                        className="h-13 px-7 text-base text-white ring-1 ring-white/25 hover:bg-white/10 hover:text-white active:bg-white/15"
                        nativeButton={false}
                        render={<Link to="/masuk" />}
                      >
                        Sudah punya akun
                      </Button>
                    </>
                  )}
                </Reveal>
                <Reveal as="p" delay={360} className="flex items-center justify-center gap-3 text-sm text-white/75 lg:justify-start">
                  <span className="flex -space-x-2">
                    <MemberAvatar name="Suami" color="#2563eb" className="ring-2 ring-ink" />
                    <MemberAvatar name="Istri" color="#db2777" className="ring-2 ring-ink" />
                  </span>
                  Gratis, satu akun keluarga untuk berdua
                </Reveal>
              </div>

              <AppPreview />
            </div>
          </div>
        </section>

        {/* The two things that set Lumbung apart, each next to what it looks like */}
        <section className="mx-auto max-w-6xl space-y-20 px-4 py-20 md:space-y-28 md:px-6 md:py-28">
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
            <Reveal effect="left" className="space-y-4">
              <h2 className="text-3xl font-extrabold sm:text-4xl">Periode ikut tanggal gajian</h2>
              <p className="max-w-md text-muted-foreground">
                Gaji masuk tanggal 25? Periode bulanan dimulai tanggal 25 dan berakhir tanggal 24 bulan
                berikutnya. Ringkasan, anggaran, dan grafik mengikuti periode ini, bukan kalender.
              </p>
            </Reveal>
            <PeriodPreview />
          </div>

          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
            <Reveal effect="right" className="space-y-4 md:order-2">
              <h2 className="text-3xl font-extrabold sm:text-4xl">Saldo setiap dompet dihitung sendiri</h2>
              <p className="max-w-md text-muted-foreground">
                Tunai, rekening bank, dan e-wallet punya saldonya masing-masing. Transfer dan tarik tunai
                memindahkan uang antardompet tanpa tercatat sebagai pengeluaran.
              </p>
            </Reveal>
            <div className="md:order-1">
              <WalletPreview />
            </div>
          </div>
        </section>

        {/* Default categories: the real list a new account starts with */}
        <section className="border-y bg-card/60">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-20">
            <Reveal className="max-w-2xl space-y-3">
              <h2 className="text-3xl font-extrabold sm:text-4xl">Kategori khas rumah tangga, sudah siap</h2>
              <p className="text-muted-foreground">
                Saat mencatat, cukup ketuk kategorinya. Daftar di bawah ini langsung tersedia begitu akun dibuat,
                dan bisa ditambah atau diubah sesuai kebutuhan keluarga.
              </p>
            </Reveal>
            <ul className="mt-8 flex flex-wrap gap-2">
              {defaultExpenseCategories.map((c, i) => (
                <Reveal
                  as="li"
                  effect="pop"
                  delay={i * 40}
                  key={c.name}
                  className="flex items-center gap-2 rounded-full border bg-card py-1.5 pr-4 pl-1.5 text-sm font-medium"
                >
                  <IconBadge icon={c.icon} color={c.color} size="sm" />
                  {c.name}
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* Planning: heading on the left, the four tools as a plain list on the right */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-[1fr_1.4fr] md:gap-16 md:px-6 md:py-28">
          <Reveal effect="left" className="space-y-3 md:sticky md:top-24 md:self-start">
            <h2 className="text-3xl font-extrabold sm:text-4xl">Rencanakan, bukan hanya mencatat</h2>
            <p className="text-muted-foreground">Atur batas belanja, kumpulkan tabungan, dan jangan lewatkan tagihan.</p>
          </Reveal>
          <ul className="divide-y border-y">
            {planning.map(({ icon: Icon, title, description }, i) => (
              <Reveal as="li" delay={i * 100} key={title} className="flex gap-4 py-6">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* Guide download and the smaller features, side by side */}
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 md:grid-cols-2 md:px-6">
          <Reveal
            effect="pop"
            className="@container relative isolate overflow-hidden rounded-[1.75rem] bg-lime px-7 pt-7 text-lime-foreground"
          >
            {/* Ornaments: the rice sprig motif and a faint terrace contour behind the text */}
            <TerraceLines className="absolute inset-0 -z-10 size-full text-lime-foreground/[0.07]" />
            <RiceSprig className="absolute -top-6 -right-6 -z-10 h-44 rotate-12 text-lime-foreground/15" />

            {/* Side by side only when the card itself is wide enough */}
            <div className="grid h-full content-between gap-6 @lg:grid-cols-[1fr_auto] @lg:items-end">
              <div className="flex flex-col items-start gap-4 @lg:self-stretch @lg:pb-7">
                <h2 className="text-2xl font-extrabold">Buku panduan</h2>
                <p className="max-w-sm opacity-80">Setiap fitur dijelaskan langkah demi langkah dalam satu file PDF.</p>
                <ul className="flex flex-wrap gap-1.5 text-xs font-semibold">
                  {["PDF", `${USER_GUIDE_CHAPTERS.length} bab`, "Bisa dicetak"].map((fact) => (
                    <li key={fact} className="rounded-full bg-lime-foreground/10 px-2.5 py-1">
                      {fact}
                    </li>
                  ))}
                </ul>
                <Button
                  size="lg"
                  className="mt-auto bg-lime-foreground text-lime shadow-none hover:bg-lime-foreground/90"
                  nativeButton={false}
                  render={<a href={USER_GUIDE_URL} download={USER_GUIDE_FILE_NAME} />}
                >
                  <Download /> Unduh panduan
                </Button>
              </div>
              <GuidePreview />
            </div>
          </Reveal>

          <div className="space-y-4 md:py-7">
            <h2 className="text-2xl font-extrabold">Juga tersedia</h2>
            <dl className="space-y-3 text-sm">
              {extras.map((item, i) => (
                <Reveal key={item.title} delay={i * 45}>
                  <dt className="font-semibold">{item.title}</dt>
                  <dd className="text-muted-foreground">{item.description}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* Closing CTA: what is ready the moment the account exists */}
        <section className="px-3 pb-16">
          <Reveal
            effect="rise"
            className="relative isolate mx-auto grid max-w-6xl gap-10 overflow-hidden rounded-[2rem] bg-ink px-6 py-14 text-ink-foreground md:grid-cols-[1.2fr_1fr] md:items-center md:rounded-[2.5rem] md:px-12 md:py-16"
          >
            <TerraceLines className="absolute inset-0 -z-10 size-full -scale-x-100 text-white/[0.08]" />
            <div className="space-y-5">
              <h2 className="text-3xl font-extrabold sm:text-5xl">
                Isi <span className="text-lime">lumbung</span> keluarga mulai hari ini
              </h2>
              <p className="max-w-md text-white/75">
                Setiap akun terpisah. Hanya keluarga Anda yang bisa melihat catatannya.
              </p>
              <Button
                variant="lime"
                size="lg"
                className="h-13 px-7 text-base"
                nativeButton={false}
                render={<Link to={signedIn ? "/beranda" : "/daftar"} />}
              >
                {signedIn ? "Buka Beranda" : "Daftar akun keluarga"}
              </Button>
            </div>
            <div>
              <p className="text-sm font-semibold text-white/75">Langsung disiapkan saat daftar:</p>
              <ul className="mt-3 space-y-2.5">
                {["Profil Suami dan Istri", "Dompet Tunai", "Kategori pemasukan dan pengeluaran"].map((item, i) => (
                  <Reveal as="li" effect="left" delay={300 + i * 120} key={item} className="flex items-center gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lime text-lime-foreground">
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                    {item}
                  </Reveal>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row md:px-6">
          <span className="flex items-center gap-2">
            <Logo className="size-6" />
            Lumbung, catatan keuangan keluarga
          </span>
          <span className="flex items-center gap-4">
            <a
              href={USER_GUIDE_URL}
              download={USER_GUIDE_FILE_NAME}
              className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
            >
              <Download className="size-4" /> Panduan (PDF)
            </a>
            <span>© {CURRENT_YEAR}</span>
          </span>
        </div>
      </footer>
    </div>
  )
}
