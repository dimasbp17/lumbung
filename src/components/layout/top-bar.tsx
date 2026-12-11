import { createElement } from "react"
import { Link, useLocation, useNavigate } from "react-router"
import { ChevronDown, ChevronLeft, Globe, LogOut, Settings, UserPlus, type LucideIcon } from "lucide-react"

import { MemberAvatar } from "@/components/common/member-avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLastMember, useMembers } from "@/hooks/use-members"
import { useScrolled } from "@/hooks/use-scrolled"
import { formatLongDate, todayWib } from "@/lib/format"
import { dockNav, mainNav, planningNav, reportNav, settingsNav } from "@/lib/navigation"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-context"

interface PageMeta {
  title: string
  /** Shows a back button to this path */
  back?: { to: string; label: string; mobileOnly?: boolean }
}

/** Planning pages are reached from "Lainnya" on phones; the sidebar covers desktop. */
const backToMore = { to: "/lainnya", label: "Lainnya", mobileOnly: true }

const pages: Record<string, PageMeta> = {
  "/beranda": { title: "Beranda" },
  "/transaksi": { title: "Transaksi" },
  "/dompet": { title: "Dompet" },
  "/anggaran": { title: "Anggaran", back: backToMore },
  "/tabungan": { title: "Tujuan tabungan", back: backToMore },
  "/tagihan": { title: "Tagihan rutin", back: backToMore },
  "/cicilan": { title: "Cicilan", back: backToMore },
  "/utang": { title: "Utang-piutang", back: backToMore },
  "/proyeksi": { title: "Proyeksi arus kas", back: backToMore },
  "/kekayaan": { title: "Kekayaan bersih", back: backToMore },
  "/laporan": { title: "Laporan", back: backToMore },
  "/aktivitas": { title: "Log aktivitas", back: backToMore },
  "/gabung": { title: "Gabung keluarga" },
  "/lainnya": { title: "Lainnya" },
  "/pengaturan": { title: "Pengaturan", back: backToMore },
  "/pengaturan/kategori": {
    title: "Kategori",
    back: { to: "/pengaturan", label: "Pengaturan" },
  },
}

/** The same icon a page has in the sidebar and dock, so the header confirms where you are. */
const pageIcons = new Map<string, LucideIcon>([
  ...[...mainNav, ...planningNav, ...reportNav, ...settingsNav, ...dockNav].map((n) => [n.to, n.icon] as const),
  ["/gabung", UserPlus],
])

function ProfileMenu() {
  const navigate = useNavigate()
  const { session, signOut } = useAuth()
  const { data: members = [] } = useMembers()
  const { memberId, isLinked, setLastMember } = useLastMember()
  const member = members.find((m) => m.id === memberId)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-11 gap-2 rounded-full px-1.5 sm:pr-3"
            aria-label="Menu profil"
          />
        }
      >
        <MemberAvatar name={member?.name ?? "?"} color={member?.color ?? "#64748b"} />
        <span className="hidden max-w-32 truncate font-medium sm:inline">{member?.name}</span>
        <ChevronDown className="hidden size-4 text-muted-foreground sm:inline" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl p-1.5">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 text-sm text-foreground">
            <MemberAvatar name={member?.name ?? "?"} color={member?.color ?? "#64748b"} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{member?.name ?? "Profil"}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">
                {session?.user.email}
              </span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        {members.length > 1 && !isLinked && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2">Profil di perangkat ini</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={memberId}
                onValueChange={(id) => {
                  if (typeof id === "string") setLastMember(id)
                }}
              >
                {members.map((m) => (
                  <DropdownMenuRadioItem key={m.id} value={m.id} className="h-10 gap-2.5 px-2">
                    <MemberAvatar name={m.name} color={m.color} size="sm" />
                    {m.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem className="h-10 gap-2.5 px-2" onClick={() => navigate("/pengaturan")}>
          <Settings /> Pengaturan
        </DropdownMenuItem>
        <DropdownMenuItem className="h-10 gap-2.5 px-2" onClick={() => navigate("/")}>
          <Globe /> Halaman depan
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" className="h-10 gap-2.5 px-2" onClick={signOut}>
          <LogOut /> Keluar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Sticky bar at the top of every app page: page icon and title on the left,
 * today's date (desktop) and the profile menu on the right. It sits flat on
 * the page at the top and turns into a solid bar once content scrolls under it.
 */
export function TopBar() {
  const { pathname } = useLocation()
  const path = pathname.replace(/\/+$/, "") || "/"
  const page = pages[path]
  const Icon = pageIcons.get(path)
  const scrolled = useScrolled()

  return (
    <header
      className={cn(
        "sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] transition-[background-color,border-color,box-shadow] duration-300 motion-reduce:transition-none",
        scrolled
          ? "border-foreground/8 bg-card/90 shadow-[0_10px_30px_-24px_rgb(0_0_0/0.45)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/70"
          : "border-transparent bg-transparent"
      )}
    >
      <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 md:h-18 lg:px-8 xl:px-10">
        <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
          {page?.back && (
            <Button
              variant="ghost"
              size="icon"
              className={cn("-ml-2 size-11 shrink-0 rounded-full", page.back.mobileOnly && "md:hidden")}
              nativeButton={false}
              render={<Link to={page.back.to} aria-label={`Kembali ke ${page.back.label}`} />}
            >
              <ChevronLeft className="size-5" />
            </Button>
          )}
          {Icon && (
            <span
              aria-hidden
              className={cn(
                "size-9 shrink-0 items-center justify-center rounded-xl bg-ink text-lime md:size-10 dark:bg-lime dark:text-lime-foreground",
                // The back button takes this place where it shows.
                !page?.back ? "flex" : page.back.mobileOnly ? "hidden md:flex" : "hidden"
              )}
            >
              {createElement(Icon, { className: "size-[1.15rem] md:size-5", strokeWidth: 2.2 })}
            </span>
          )}
          <h1 className="truncate text-xl font-bold tracking-tight md:text-2xl">{page?.title ?? "Lumbung"}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {/* Beranda already greets with the date. */}
          {path !== "/beranda" && (
            <>
              <p className="hidden text-sm text-muted-foreground lg:block">{formatLongDate(todayWib())}</p>
              <span aria-hidden className="hidden h-6 w-px bg-border lg:block" />
            </>
          )}
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}
