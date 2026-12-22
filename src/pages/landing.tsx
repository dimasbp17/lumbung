import { Link } from "react-router"
import { Check, Download } from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { HarvestScene } from "@/components/landing/harvest-scene"
import { HeroDemo } from "@/components/landing/hero-demo"
import { RiceSprig, TerraceLines } from "@/components/landing/ornaments"
import { PeriodTimeline } from "@/components/landing/period-timeline"
import { Reveal } from "@/components/landing/reveal"
import { Logo } from "@/components/layout/logo"
import { Button } from "@/components/ui/button"
import { useScrolled } from "@/hooks/use-scrolled"
import { USER_GUIDE_CHAPTERS, USER_GUIDE_FILE_NAME, USER_GUIDE_URL } from "@/lib/user-guide"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-context"

const sections = [
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#fitur", label: "Fitur" },
  { href: "#panduan", label: "Panduan" },
]

/** The features the timeline does not cover, grouped by the need they answer. */
const featureGroups = [
  {
    title: "Dipakai berdua",
    items: [
      { title: "Login keluarga", description: "Pasangan masuk dengan email sendiri ke catatan yang sama." },
      { title: "Log aktivitas", description: "Lihat siapa menambah, mengubah, atau menghapus catatan." },
      { title: "Kunci PIN", description: "Kunci aplikasi di HP dengan PIN 6 angka." },
    ],
  },
  {
    title: "Cepat dicatat",
    items: [
      { title: "Catat tanpa sinyal", description: "Transaksi tersimpan di HP dan terkirim saat online." },
      { title: "Bagi ke beberapa kategori", description: "Satu struk belanja dibagi ke dapur, mandi, dan lainnya." },
      { title: "Foto struk", description: "Lampirkan foto struk belanja pada transaksi." },
      { title: "Pengingat tagihan", description: "Notifikasi pagi hari saat tagihan jatuh tempo." },
    ],
  },
  {
    title: "Melihat lebih jauh",
    items: [
      { title: "Proyeksi arus kas", description: "Perkiraan saldo sampai gajian, dengan peringatan bila kurang." },
      { title: "Cicilan", description: "KPR, kendaraan, dan paylater: sisa dan bulan lunasnya." },
      { title: "Utang-piutang", description: "Pinjaman ke dan dari orang lain, dicatat sampai lunas." },
      { title: "Kekayaan bersih", description: "Aset dikurangi utang dan cicilan, dari bulan ke bulan." },
    ],
  },
  {
    title: "Data milik Anda",
    items: [
      { title: "Laporan dan ekspor", description: "Laporan bulanan dan tahunan, ekspor ke PDF, Excel, atau CSV." },
      { title: "Cadangan data", description: "Unduh semua catatan ke satu file dan pulihkan kapan saja." },
    ],
  },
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
      <header
        className={cn(
          "sticky top-0 z-30 border-b bg-background pt-[env(safe-area-inset-top)] transition-colors",
          scrolled ? "border-border" : "border-transparent"
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 md:px-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo className="size-8" />
            <span className="font-heading text-lg font-extrabold tracking-tight">Lumbung</span>
          </Link>
          <nav aria-label="Bagian halaman" className="hidden md:flex">
            {sections.map((s) => (
              <a
                key={s.href}
                href={s.href}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {s.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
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
          </div>
        </div>
      </header>

      <main>
        {/* Hero: the promise on the left, the product itself on the right */}
        <section className="relative isolate overflow-hidden bg-ink text-ink-foreground">
          <HarvestScene className="-z-10" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-56 md:px-6 md:pt-16 lg:pb-44 xl:pb-36 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div className="space-y-6">
              <h1 className="text-[2.5rem] leading-[1.08] font-extrabold tracking-tight text-balance sm:text-6xl">
                Catat uang keluarga berdua, dari gajian ke gajian
              </h1>
              <p className="max-w-lg text-lg text-white/80">
                Suami dan istri mencatat di tempat yang sama. Kapan pun dibuka, terlihat berapa uang yang tersisa
                dan ke mana perginya.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="lime"
                  size="lg"
                  className="h-13 px-7"
                  nativeButton={false}
                  render={<Link to={signedIn ? "/beranda" : "/daftar"} />}
                >
                  {signedIn ? "Buka Beranda" : "Daftar akun keluarga"}
                </Button>
                {!signedIn && (
                  <Button
                    size="lg"
                    variant="ghost"
                    className="h-13 px-7 text-white ring-1 ring-white/30 hover:bg-white/10 hover:text-white dark:hover:bg-white/10"
                    nativeButton={false}
                    render={<Link to="/masuk" />}
                  >
                    Sudah punya akun
                  </Button>
                )}
              </div>
              <p className="text-sm text-white/80">Gratis. Satu akun keluarga untuk berdua.</p>
            </div>
            <HeroDemo />
          </div>
        </section>

        {/* The core features in the order a family meets them */}
        <section id="cara-kerja" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 md:px-6 md:py-28">
          <div className="mb-12 max-w-2xl space-y-3 md:mb-16">
            <h2 className="text-3xl font-extrabold text-balance sm:text-5xl">Satu periode bersama Lumbung</h2>
            <p className="text-lg text-muted-foreground">
              Contoh untuk keluarga yang gajian tanggal 25. Tanggalnya bisa Anda atur sendiri.
            </p>
          </div>
          <PeriodTimeline />
        </section>

        {/* Default categories: the real list a new account starts with */}
        <section className="border-y bg-card">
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

        {/* Everything else, as a plain index */}
        <section id="fitur" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 md:px-6 md:py-28">
          <h2 className="max-w-2xl text-3xl font-extrabold text-balance sm:text-4xl">
            Fitur lain untuk urusan rumah tangga
          </h2>
          <div className="mt-10 divide-y border-y">
            {featureGroups.map((group) => (
              <div key={group.title} className="grid gap-5 py-8 md:grid-cols-[14rem_1fr] md:gap-10">
                <h3 className="text-xl font-bold">{group.title}</h3>
                <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
                  {group.items.map((item) => (
                    <div key={item.title}>
                      <dt className="font-semibold">{item.title}</dt>
                      <dd className="mt-0.5 text-sm text-muted-foreground">{item.description}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section id="panduan" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-6 md:px-6">
          <Reveal
            effect="rise"
            className="@container relative isolate overflow-hidden rounded-[1.75rem] bg-lime px-7 pt-7 md:px-12 md:pt-10 text-lime-foreground"
          >
            {/* Ornaments: the rice sprig motif and a faint terrace contour behind the text */}
            <TerraceLines className="absolute inset-0 -z-10 size-full text-lime-foreground/[0.07]" />
            <RiceSprig className="absolute -top-6 -right-6 -z-10 h-44 rotate-12 text-lime-foreground/15" />

            {/* Side by side only when the card itself is wide enough */}
            <div className="grid h-full content-between gap-6 @lg:grid-cols-[1fr_auto] @lg:items-end">
              <div className="flex flex-col items-start gap-4 @lg:self-stretch @lg:pb-7">
                <h2 className="text-3xl font-extrabold sm:text-4xl">Buku panduan</h2>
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
        </section>

        {/* Closing CTA: what is ready the moment the account exists */}
        <section className="px-4 pb-16 md:px-6">
          <Reveal
            effect="rise"
            className="relative isolate mx-auto grid max-w-6xl gap-10 overflow-hidden rounded-[2rem] bg-ink px-6 py-14 text-ink-foreground md:grid-cols-[1.2fr_1fr] md:items-center md:rounded-[2.5rem] md:px-12 md:py-16"
          >
            <TerraceLines className="absolute inset-0 -z-10 size-full -scale-x-100 text-white/[0.08]" />
            <div className="space-y-5">
              <h2 className="text-3xl font-extrabold sm:text-5xl">
                Isi lumbung keluarga mulai hari ini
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
