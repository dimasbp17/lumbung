import { useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarRange,
  Camera,
  Car,
  DatabaseBackup,
  Download,
  FileText,
  GraduationCap,
  HandCoins,
  HeartHandshake,
  Home,
  LockKeyhole,
  Moon,
  PiggyBank,
  Plane,
  Repeat,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Tags,
  Target,
  Users,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react"

import { AnimatedLogo } from "@/components/common/animated-logo"
import { IconBadge } from "@/components/common/icon-badge"
import { MemberAvatar } from "@/components/common/member-avatar"
import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { formatRupiah } from "@/lib/format"
import { USER_GUIDE_FILE_NAME, USER_GUIDE_URL } from "@/lib/user-guide"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-context"

interface Feature {
  icon: LucideIcon
  title: string
  description: string
}

const features: Feature[] = [
  {
    icon: Users,
    title: "Satu akun untuk berdua",
    description:
      "Suami dan istri memakai akun yang sama. Setiap transaksi mencatat siapa yang mencatatnya.",
  },
  {
    icon: Zap,
    title: "Catat dalam hitungan detik",
    description:
      "Tombol catat selalu terlihat. Pilih kategori dengan sekali ketuk, langsung tersimpan.",
  },
  {
    icon: Wallet,
    title: "Saldo dompet otomatis",
    description:
      "Tunai, rekening bank, dan e-wallet. Saldo dihitung sendiri, termasuk transfer dan tarik tunai.",
  },
  {
    icon: CalendarRange,
    title: "Periode ikut tanggal gajian",
    description:
      "Atur awal periode bulanan sesuai tanggal gajian, misalnya tanggal 25 sampai 24 bulan berikutnya.",
  },
  {
    icon: Tags,
    title: "Kategori sesuai kebutuhan",
    description:
      "Sudah tersedia kategori khas keluarga seperti arisan, cicilan, dan zakat. Bisa ditambah dan diubah.",
  },
  {
    icon: ShieldCheck,
    title: "Data tetap milik keluarga",
    description:
      "Setiap akun terpisah dan terlindungi. Hanya keluarga Anda yang bisa melihat catatannya.",
  },
]

const steps = [
  {
    title: "Daftar akun keluarga",
    description: "Profil Suami, Istri, dompet tunai, dan kategori bawaan langsung disiapkan.",
  },
  {
    title: "Atur dompet & periode",
    description: "Tambahkan rekening dan e-wallet beserta saldo awalnya, lalu pilih tanggal gajian.",
  },
  {
    title: "Catat setiap transaksi",
    description: "Lihat ke mana uang pergi lewat ringkasan dan grafik pengeluaran per kategori.",
  },
]

const planning: Feature[] = [
  { icon: Target, title: "Anggaran", description: "Batas belanja per kategori setiap periode, lengkap dengan peringatan saat hampir habis." },
  { icon: PiggyBank, title: "Tujuan tabungan", description: "Menabung untuk mudik, sekolah, atau umrah — terlihat berapa yang perlu disisihkan tiap bulan." },
  { icon: Repeat, title: "Tagihan rutin", description: "Listrik, SPP, dan cicilan muncul saat jatuh tempo. Catat dengan sekali ketuk." },
  { icon: HandCoins, title: "Utang-piutang", description: "Catat pinjaman ke dan dari orang lain beserta cicilannya sampai lunas." },
]

const comingSoon: Feature[] = [
  { icon: FileText, title: "Laporan & ekspor", description: "Laporan bulanan dan tahunan, ekspor Excel dan PDF." },
  { icon: DatabaseBackup, title: "Cadangan data", description: "Backup dan pulihkan seluruh catatan keluarga." },
  { icon: Camera, title: "Foto struk", description: "Lampirkan foto struk belanja pada transaksi." },
  { icon: LockKeyhole, title: "Kunci PIN", description: "Amankan aplikasi di HP dengan PIN." },
]

/** Everyday family spending, scrolling past in the marquee strip. */
const marqueeItems: { icon: LucideIcon; label: string }[] = [
  { icon: ShoppingBasket, label: "Belanja dapur" },
  { icon: HeartHandshake, label: "Arisan" },
  { icon: GraduationCap, label: "SPP anak" },
  { icon: Moon, label: "Zakat & sedekah" },
  { icon: Car, label: "Cicilan motor" },
  { icon: Zap, label: "Listrik & air" },
  { icon: Plane, label: "Mudik lebaran" },
  { icon: Home, label: "Kontrakan" },
  { icon: Utensils, label: "Makan di luar" },
  { icon: PiggyBank, label: "Tabungan umrah" },
]

const CURRENT_YEAR = new Date().getFullYear()

/** Illustrative rows for the app preview in the hero. */
const previewTransactions = [
  { icon: "shopping-basket", color: "#84cc16", name: "Belanja Dapur", note: "Pasar pagi", amount: 185_000, by: "Istri", byColor: "#db2777" },
  { icon: "zap", color: "#eab308", name: "Listrik & Air", note: "Token listrik", amount: 200_000, by: "Suami", byColor: "#2563eb" },
  { icon: "graduation-cap", color: "#8b5cf6", name: "Pendidikan", note: "SPP anak", amount: 350_000, by: "Istri", byColor: "#db2777" },
]

function AppPreview() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-sm animate-rise anim-delay-200 lg:mr-0">
      {/* Floating chip: income */}
      <div className="absolute -top-5 -left-4 z-10 animate-float rounded-2xl bg-card p-3 pr-4 text-card-foreground shadow-elevated sm:-left-10">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-lime text-lime-foreground">
            <ArrowDownLeft className="size-4.5" strokeWidth={2.5} />
          </span>
          <span>
            <span className="block text-xs text-muted-foreground">Gaji masuk</span>
            <span className="block font-heading text-sm font-bold tabular-nums">+{formatRupiah(8_500_000)}</span>
          </span>
        </div>
      </div>

      {/* Floating chip: budget */}
      <div className="absolute -right-3 bottom-24 z-10 w-44 animate-float-slow rounded-2xl bg-card p-3 text-card-foreground shadow-elevated anim-delay-1500 sm:-right-10">
        <p className="flex items-center justify-between text-xs">
          <span className="font-semibold">Anggaran dapur</span>
          <span className="text-muted-foreground tabular-nums">72%</span>
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full w-[72%] rounded-full bg-linear-to-r from-primary to-lime" />
        </div>
      </div>

      {/* Balance card */}
      <div className="glass relative overflow-hidden rounded-[1.75rem] p-5 text-white">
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

      {/* Transactions */}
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
  )
}

/** Small pill above a section title. */
function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold tracking-wide text-accent-foreground uppercase",
        className
      )}
    >
      {children}
    </span>
  )
}

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="reveal mx-auto mb-10 max-w-2xl space-y-3 text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  )
}

/** true once the window has scrolled past a few pixels. */
function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > threshold)
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold)
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [threshold])
  return scrolled
}

export function LandingPage() {
  const { session } = useAuth()
  const signedIn = Boolean(session)
  const scrolled = useScrolled()
  const [featured, ...otherFeatures] = features

  return (
    <div className="relative min-h-svh overflow-x-clip">
      {/* Header: a floating pill that turns glassy once the page scrolls */}
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div
          className={cn(
            "mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-full pr-2 pl-3 transition-[background-color,box-shadow] duration-300 md:pl-4",
            scrolled
              ? "bg-card/75 shadow-elevated ring-1 ring-foreground/5 backdrop-blur-xl"
              : "bg-transparent"
          )}
        >
          <Link to="/" className="flex items-center gap-2.5">
            <Logo className="size-8" />
            <span className="font-heading text-lg font-extrabold tracking-tight">Lumbung</span>
          </Link>
          <nav className="flex items-center gap-1.5">
            {signedIn ? (
              <Button nativeButton={false} render={<Link to="/beranda" />}>
                Buka Beranda <ArrowRight />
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
        {/* Hero: an ink panel inset from the page edges */}
        <section className="px-3 pt-3">
          <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-hero md:rounded-[2.5rem]">
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-grid" />
            <div aria-hidden className="pointer-events-none absolute -top-32 right-0 -z-10 size-96 animate-drift rounded-full bg-lime/20 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-20 -z-10 size-[28rem] animate-drift rounded-full bg-emerald-500/25 blur-3xl anim-delay-5000" />

            <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24 lg:grid-cols-[1.1fr_1fr]">
              <div className="space-y-7 text-center lg:text-left">
                <span className="glass inline-flex animate-rise items-center gap-2 rounded-full py-1.5 pr-3.5 pl-2 text-sm text-white/85">
                  <span className="relative flex size-2">
                    <span className="absolute inset-0 animate-ping-soft rounded-full bg-lime" />
                    <span className="relative size-2 rounded-full bg-lime" />
                  </span>
                  Gratis untuk keluarga Indonesia
                </span>
                <h1 className="animate-rise text-[2.6rem] leading-[1.05] font-extrabold tracking-tight anim-delay-80 sm:text-6xl">
                  Catat keuangan keluarga,{" "}
                  <span className="relative inline-block text-lime">
                    bersama-sama.
                    <svg
                      aria-hidden
                      viewBox="0 0 300 12"
                      preserveAspectRatio="none"
                      className="absolute -bottom-2 left-0 h-3 w-full text-lime/60"
                    >
                      <path d="M2 9 C 80 2, 200 2, 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <p className="mx-auto max-w-lg animate-rise text-lg text-white/70 anim-delay-160 lg:mx-0">
                  Lumbung membantu suami dan istri mencatat pemasukan, pengeluaran, dan saldo
                  setiap dompet di satu tempat — supaya tahu ke mana uang keluarga pergi.
                </p>
                <div className="flex animate-rise flex-col gap-3 anim-delay-240 sm:flex-row sm:justify-center lg:justify-start">
                  {signedIn ? (
                    <Button variant="lime" size="lg" className="h-13 px-7 text-base" nativeButton={false} render={<Link to="/beranda" />}>
                      Buka Beranda <ArrowRight />
                    </Button>
                  ) : (
                    <>
                      <Button variant="lime" size="lg" className="group h-13 px-7 text-base" nativeButton={false} render={<Link to="/daftar" />}>
                        Mulai sekarang
                        <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                      </Button>
                      <Button
                        size="lg"
                        variant="ghost"
                        className="h-13 px-7 text-base text-white ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
                        nativeButton={false}
                        render={<Link to="/masuk" />}
                      >
                        Sudah punya akun
                      </Button>
                    </>
                  )}
                </div>
                <div className="flex animate-rise items-center justify-center gap-3 text-sm text-white/70 anim-delay-320 lg:justify-start">
                  <span className="flex -space-x-2">
                    <MemberAvatar name="Suami" color="#2563eb" className="ring-2 ring-ink" />
                    <MemberAvatar name="Istri" color="#db2777" className="ring-2 ring-ink" />
                  </span>
                  Satu akun, dipakai berdua
                </div>
              </div>

              <AppPreview />
            </div>
          </div>
        </section>

        {/* Marquee of everyday spending */}
        <section aria-label="Contoh kategori" className="relative overflow-hidden py-8 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
          <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex gap-3">
                {marqueeItems.map(({ icon: Icon, label }) => (
                  <li
                    key={label}
                    className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium whitespace-nowrap shadow-soft"
                  >
                    <Icon className="size-4 text-primary" />
                    {label}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </section>

        {/* Features: bento grid */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
          <SectionHeading
            eyebrow="Fitur"
            title="Dibuat untuk keuangan rumah tangga"
            description="Bukan aplikasi akuntansi yang rumit. Cukup yang dibutuhkan keluarga setiap hari."
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Featured card */}
            <div className="reveal relative isolate overflow-hidden rounded-[1.75rem] bg-hero p-7 sm:col-span-2 lg:row-span-2">
              <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-grid" />
              <span className="flex size-12 items-center justify-center rounded-2xl bg-lime text-lime-foreground">
                <featured.icon className="size-6" />
              </span>
              <h3 className="mt-5 text-2xl font-extrabold sm:text-3xl">{featured.title}</h3>
              <p className="mt-2 max-w-md text-white/70">{featured.description}</p>
              <div aria-hidden className="mt-8 grid max-w-md gap-2">
                {[
                  { name: "Istri", color: "#db2777", what: "Belanja Dapur", amount: 185_000, delay: "" },
                  { name: "Suami", color: "#2563eb", what: "Bensin motor", amount: 40_000, delay: "anim-delay-1200" },
                ].map((r) => (
                  <div key={r.name} className={cn("glass flex animate-float-slow items-center gap-3 rounded-2xl p-3", r.delay)}>
                    <MemberAvatar name={r.name} color={r.color} />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold">{r.what}</span>
                      <span className="block text-xs text-white/60">Dicatat oleh {r.name}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">−{formatRupiah(r.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            {otherFeatures.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="surface reveal group space-y-3 p-6 transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-elevated"
              >
                <span className="flex size-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground transition-colors duration-300 group-hover:bg-ink group-hover:text-lime">
                  <Icon className="size-5" />
                </span>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            ))}

            {/* User guide */}
            <div className="reveal flex flex-col justify-between gap-5 rounded-[1.75rem] bg-lime p-6 text-lime-foreground">
              <span className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime-foreground text-lime">
                  <BookOpen className="size-5" />
                </span>
                <span>
                  <span className="block text-lg font-bold">Buku panduan</span>
                  <span className="block text-sm opacity-75">Setiap fitur, langkah demi langkah (PDF).</span>
                </span>
              </span>
              <Button
                size="lg"
                className="bg-lime-foreground text-lime shadow-none hover:bg-lime-foreground/90"
                nativeButton={false}
                render={<a href={USER_GUIDE_URL} download={USER_GUIDE_FILE_NAME} />}
              >
                <Download /> Unduh panduan
              </Button>
            </div>
          </div>
        </section>

        {/* Planning features */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
          <SectionHeading
            eyebrow="Perencanaan"
            title="Rencanakan, bukan hanya mencatat"
            description="Atur batas belanja, kumpulkan tabungan, dan jangan lewatkan tagihan."
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {planning.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="surface reveal group relative space-y-3 overflow-hidden p-6 transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-elevated"
              >
                <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-lime/0 blur-2xl transition-colors duration-500 group-hover:bg-lime/40" />
                <span className="relative flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <h3 className="relative text-lg font-bold">{title}</h3>
                <p className="relative text-sm text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
          <SectionHeading eyebrow="Cara mulai" title="Mulai dalam tiga langkah" />
          <ol className="relative grid gap-4 md:grid-cols-3">
            {/* Dashed line connecting the steps (desktop) */}
            <div aria-hidden className="pointer-events-none absolute top-12 right-[16%] left-[16%] hidden border-t-2 border-dashed border-primary/25 md:block" />
            {steps.map((step, i) => (
              <li key={step.title} className="surface reveal relative p-6">
                <span className="flex size-12 items-center justify-center rounded-full bg-ink font-heading text-lg font-extrabold text-lime ring-4 ring-background">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Coming soon */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6">
          <SectionHeading eyebrow="Segera hadir" title="Yang sedang disiapkan" description="Fitur berikutnya untuk Lumbung." />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {comingSoon.map(({ icon: Icon, title, description }) => (
              <div key={title} className="reveal rounded-[1.5rem] border-2 border-dashed p-5">
                <span className="flex items-center justify-between">
                  <Icon className="size-5 text-muted-foreground" />
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[0.7rem] font-semibold text-muted-foreground">
                    <Sparkles className="size-3" /> Segera
                  </span>
                </span>
                <h3 className="mt-3 font-bold">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="px-3 pt-6 pb-16">
          <div className="reveal relative isolate mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-hero px-6 py-14 text-center md:rounded-[2.5rem] md:py-20">
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-grid" />
            <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/2 -z-10 size-96 -translate-x-1/2 animate-drift rounded-full bg-lime/20 blur-3xl" />
            <div className="mx-auto max-w-xl space-y-6">
              <AnimatedLogo variant="intro" className="mx-auto size-16" />
              <h2 className="text-3xl font-extrabold sm:text-5xl">
                Isi <span className="text-lime">lumbung</span> keluarga mulai hari ini
              </h2>
              <p className="text-white/70">
                Daftar satu akun, pakai berdua. Profil, dompet, dan kategori langsung siap.
              </p>
              <Button
                variant="lime"
                size="lg"
                className="h-13 px-7 text-base"
                nativeButton={false}
                render={<Link to={signedIn ? "/beranda" : "/daftar"} />}
              >
                {signedIn ? "Buka Beranda" : "Daftar akun keluarga"} <ArrowRight />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row md:px-6">
          <span className="flex items-center gap-2">
            <Logo className="size-6" />
            Lumbung — catatan keuangan keluarga
          </span>
          <span className="flex items-center gap-4">
            <a
              href={USER_GUIDE_URL}
              download={USER_GUIDE_FILE_NAME}
              className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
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
