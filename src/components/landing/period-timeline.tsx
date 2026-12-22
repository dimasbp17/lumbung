import type { ReactNode } from "react"
import { ArrowLeftRight, Check } from "lucide-react"

import { IconBadge } from "@/components/common/icon-badge"
import { ProgressBar } from "@/components/common/progress-bar"
import { Reveal } from "@/components/landing/reveal"
import { formatRupiah } from "@/lib/format"
import { cn } from "@/lib/utils"

const PAYDAY = 25
const calendarDays = [22, 23, 24, 25, 26, 27, 28]

/** Illustrative figures for the previews below. */
const wallets = [
  { icon: "landmark", color: "#2563eb", name: "Rekening bank", balance: 9_800_000 },
  { icon: "smartphone", color: "#0891b2", name: "E-wallet", balance: 2_000_000 },
  { icon: "banknote", color: "#16a34a", name: "Dompet Tunai", balance: 650_000 },
]
const bills = [
  { icon: "zap", color: "#eab308", name: "Token listrik", due: "Hari ini", amount: 200_000 },
  { icon: "graduation-cap", color: "#8b5cf6", name: "SPP anak", due: "3 hari lagi", amount: 350_000 },
]
const budgets = [
  { icon: "shopping-basket", color: "#84cc16", name: "Belanja Dapur", used: 0.72, reserved: 0, left: 560_000 },
  { icon: "zap", color: "#eab308", name: "Listrik & Air", used: 0.4, reserved: 0.4, left: 100_000 },
]

function PeriodPreview() {
  return (
    <div className="group surface p-5">
      <p className="text-sm font-semibold">Awal periode: tanggal {PAYDAY}</p>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {calendarDays.map((day) => (
          <span
            key={day}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl text-sm tabular-nums",
              day === PAYDAY ? "bg-primary font-bold text-primary-foreground" : "bg-muted text-muted-foreground"
            )}
          >
            {day}
          </span>
        ))}
      </div>
    </div>
  )
}

function WalletPreview() {
  return (
    <div className="surface p-2">
      {wallets.map((w) => (
        <div key={w.name} className="flex items-center gap-3 px-3 py-2.5">
          <IconBadge icon={w.icon} color={w.color} size="sm" shape="square" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{w.name}</span>
          <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{formatRupiah(w.balance)}</span>
        </div>
      ))}
      <div className="m-1 mt-2 flex items-center gap-3 rounded-xl bg-muted px-3 py-3 text-sm">
        <ArrowLeftRight className="size-4 shrink-0 text-primary" />
        <span className="min-w-0">
          <span className="block font-semibold">Tarik tunai {formatRupiah(500_000)}</span>
          <span className="block text-xs text-muted-foreground">Rekening bank ke Dompet Tunai</span>
        </span>
      </div>
    </div>
  )
}

function BillPreview() {
  return (
    <div className="surface divide-y px-4">
      {bills.map((b, i) => (
        <div key={b.name} className="flex items-center gap-3 py-3.5">
          <IconBadge icon={b.icon} color={b.color} shape="square" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{b.name}</span>
            <span className="block text-xs text-muted-foreground tabular-nums">
              {b.due}, {formatRupiah(b.amount)}
            </span>
          </span>
          {i === 0 && (
            <span className="flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
              <Check className="size-3.5" /> Catat
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

function BudgetPreview() {
  return (
    <div className="surface space-y-5 p-5">
      {budgets.map((b) => (
        <div key={b.name} className="flex items-center gap-3">
          <IconBadge icon={b.icon} color={b.color} size="sm" shape="square" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex justify-between gap-2 text-sm">
              <span className="truncate font-semibold">{b.name}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">Sisa {formatRupiah(b.left)}</span>
            </div>
            <ProgressBar value={b.used} reserved={b.reserved} color={b.color} />
          </div>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">Bagian bergaris: dipesan tagihan yang belum dibayar.</p>
    </div>
  )
}

function SavingsPreview() {
  return (
    <div className="surface space-y-3 p-5">
      <div className="flex items-center gap-3">
        <IconBadge icon="piggy-bank" color="#0891b2" shape="square" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">Mudik Lebaran</span>
          <span className="block text-xs text-muted-foreground tabular-nums">Target {formatRupiah(6_000_000)}</span>
        </span>
      </div>
      <p className="flex items-baseline justify-between">
        <span className="font-heading text-xl font-bold tabular-nums">{formatRupiah(3_900_000)}</span>
        <span className="text-sm text-muted-foreground tabular-nums">65%</span>
      </p>
      <ProgressBar value={0.65} />
    </div>
  )
}

const stops: { when: string; title: string; description: string; preview: ReactNode }[] = [
  {
    when: "Tanggal 25",
    title: "Gaji masuk, periode baru dimulai",
    description:
      "Periode bulanan mengikuti tanggal gajian Anda, bukan tanggal 1. Ringkasan, anggaran, dan grafik ikut menyesuaikan.",
    preview: <PeriodPreview />,
  },
  {
    when: "Setiap hari",
    title: "Belanja dicatat, saldo dihitung sendiri",
    description:
      "Tunai, rekening bank, dan e-wallet punya saldonya masing-masing. Tarik tunai hanya memindahkan uang, jadi tidak tercatat sebagai pengeluaran.",
    preview: <WalletPreview />,
  },
  {
    when: "Saat jatuh tempo",
    title: "Tagihan muncul sebelum terlewat",
    description: "Listrik, SPP, dan cicilan tampil di Beranda menjelang jatuh tempo. Sudah dibayar? Tekan Catat.",
    preview: <BillPreview />,
  },
  {
    when: "Tengah periode",
    title: "Terlihat berapa yang masih aman dipakai",
    description:
      "Beri batas belanja per kategori. Lumbung ikut menghitung tagihan yang belum dibayar, supaya sisanya tidak terlanjur terpakai.",
    preview: <BudgetPreview />,
  },
  {
    when: "Tanggal 24",
    title: "Tutup periode, sisanya ditabung",
    description:
      "Lihat laporan periode ini, lalu setor sisanya ke tujuan keluarga: mudik, sekolah, atau umrah.",
    preview: <SavingsPreview />,
  },
]

/** The features told in the order a family meets them, from one payday to the next. */
export function PeriodTimeline() {
  return (
    <ol className="ml-2 border-l-2 border-primary/25">
      {stops.map((s) => (
        <li key={s.title} className="relative pb-14 pl-7 last:pb-0 md:pb-20 md:pl-12">
          <span
            aria-hidden
            className="absolute top-1 -left-[0.5625rem] size-4 rounded-full border-4 border-background bg-primary"
          />
          <div className="grid items-center gap-6 md:grid-cols-[1.1fr_1fr] md:gap-14">
            <div>
              <p className="font-semibold text-primary">{s.when}</p>
              <h3 className="mt-1 text-2xl font-bold text-balance sm:text-3xl">{s.title}</h3>
              <p className="mt-3 max-w-md text-muted-foreground">{s.description}</p>
            </div>
            <Reveal effect="rise" className="w-full max-w-md md:justify-self-end">
              <div aria-hidden>{s.preview}</div>
            </Reveal>
          </div>
        </li>
      ))}
    </ol>
  )
}
