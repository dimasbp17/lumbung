import {
  ArrowLeftRight,
  ChartColumn,
  CreditCard,
  Gem,
  History,
  HandCoins,
  House,
  LayoutGrid,
  PiggyBank,
  Repeat,
  Settings,
  ShoppingBasket,
  Tags,
  Target,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Short explanation, shown on the "Lainnya" page */
  description?: string
}

export interface NavSection {
  title: string
  items: NavItem[]
}

/** Day-to-day pages. */
export const mainNav: NavItem[] = [
  { to: "/beranda", label: "Beranda", icon: House },
  { to: "/transaksi", label: "Transaksi", icon: ArrowLeftRight },
  { to: "/dompet", label: "Dompet", icon: Wallet },
]

/** Every other feature, grouped by what the user wants to do. */
export const navSections: NavSection[] = [
  {
    title: "Rencana",
    items: [
      { to: "/anggaran", label: "Anggaran", icon: Target, description: "Batas belanja per kategori" },
      { to: "/tabungan", label: "Tabungan", icon: PiggyBank, description: "Tujuan dan setoran tabungan" },
      { to: "/belanja", label: "Daftar belanja", icon: ShoppingBasket, description: "Barang yang mau dibeli, per judul dan tanggal" },
      { to: "/proyeksi", label: "Proyeksi", icon: TrendingUp, description: "Perkiraan saldo sampai gajian" },
    ],
  },
  {
    title: "Tagihan dan utang",
    items: [
      { to: "/tagihan", label: "Tagihan rutin", icon: Repeat, description: "Listrik, SPP, langganan, gaji" },
      { to: "/cicilan", label: "Cicilan", icon: CreditCard, description: "KPR, kendaraan, kartu kredit, paylater" },
      { to: "/utang", label: "Utang-piutang", icon: HandCoins, description: "Pinjam-meminjam dengan kerabat" },
    ],
  },
  {
    title: "Laporan",
    items: [
      { to: "/laporan", label: "Laporan", icon: ChartColumn, description: "Bulanan, tahunan, dan ekspor" },
      { to: "/kekayaan", label: "Kekayaan bersih", icon: Gem, description: "Aset dikurangi utang, dari bulan ke bulan" },
      { to: "/aktivitas", label: "Log aktivitas", icon: History, description: "Siapa mengubah apa, dan kapan" },
    ],
  },
]

export const settingsNav: NavItem[] = [
  { to: "/pengaturan", label: "Pengaturan", icon: Settings, description: "Profil, periode, tampilan" },
  { to: "/pengaturan/kategori", label: "Kategori", icon: Tags, description: "Atur kategori transaksi" },
]

/** The mobile tab bar: two links, the add button, two links. */
export const dockNav: NavItem[] = [
  mainNav[0],
  mainNav[1],
  mainNav[2],
  { to: "/lainnya", label: "Lainnya", icon: LayoutGrid },
]

/** Paths reached through the "Lainnya" page, so its tab stays highlighted there. */
export const morePaths = [
  "/lainnya",
  ...navSections.flatMap((s) => s.items.map((n) => n.to)),
  "/pengaturan",
]
