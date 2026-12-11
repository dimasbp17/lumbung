import { useEffect } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router"
import { Plus } from "lucide-react"

import { Logo } from "@/components/layout/logo"
import { TopBar } from "@/components/layout/top-bar"
import { MemberChoicePrompt } from "@/components/members/member-choice-prompt"
import { OfflineBanner } from "@/components/pwa/offline-banner"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { dockNav, mainNav, morePaths, planningNav, reportNav, settingsNav, type NavItem } from "@/lib/navigation"
import { takePendingInvite } from "@/lib/invite"
import { cn } from "@/lib/utils"
import { useTransactionForm } from "@/providers/transaction-form-context"

function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.to === "/lainnya") return morePaths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function DockLink({ item }: { item: NavItem }) {
  const { pathname } = useLocation()
  const active = isActivePath(pathname, item)
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium transition-colors",
        active ? "text-primary" : "text-muted-foreground"
      )}
    >
      <span
        className={cn(
          "flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300",
          active ? "bg-ink text-lime shadow-soft dark:bg-lime dark:text-lime-foreground" : "group-hover:bg-muted"
        )}
      >
        <Icon className="size-5.5" strokeWidth={active ? 2.4 : 2} />
      </span>
      {item.label}
    </Link>
  )
}

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      className={({ isActive }) =>
        cn(
          "relative flex h-11 items-center gap-3 rounded-full px-4 text-[0.95rem] transition-colors",
          isActive
            ? "bg-sidebar-accent font-semibold text-sidebar-foreground [&_svg]:text-sidebar-accent-foreground"
            : "text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        )
      }
    >
      <Icon className="size-5" />
      {item.label}
    </NavLink>
  )
}

export function AppLayout() {
  const { openForm } = useTransactionForm()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // Back to an invite link that was opened before signing in.
  useEffect(() => {
    const code = takePendingInvite()
    if (code && window.location.pathname !== "/gabung") navigate(`/gabung?kode=${encodeURIComponent(code)}`)
  }, [navigate])
  // Load lookup data early so the form & transaction lists are ready right away.
  useLookups()

  return (
    <div className="min-h-svh md:flex">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 isolate hidden h-svh w-68 shrink-0 flex-col gap-6 overflow-hidden border-r border-sidebar-border bg-sidebar px-5 py-7 text-sidebar-foreground md:flex">
        {/* Ornaments: grid and soft glows */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-grid opacity-60" />
          <div className="absolute -top-24 -right-24 size-64 animate-drift rounded-full bg-lime/20 blur-3xl" />
          <div className="absolute -bottom-24 -left-16 size-72 animate-drift rounded-full bg-emerald-500/25 blur-3xl anim-delay-4000" />
        </div>

        <Link to="/beranda" className="flex items-center gap-3 px-1">
          <Logo />
          <div className="leading-tight">
            <p className="font-heading text-lg font-extrabold tracking-tight">Lumbung</p>
            <p className="text-xs text-sidebar-foreground/60">Keuangan keluarga</p>
          </div>
        </Link>
        <Button
          variant="lime"
          size="lg"
          onClick={() => openForm()}
          className="relative h-12 w-full overflow-hidden"
        >
          <Plus className="size-5" strokeWidth={2.5} /> Catat transaksi
          <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-white/35 blur-md" />
        </Button>
        {/* Scrolls on short screens */}
        <nav className="scrollbar-subtle -mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2">
          {mainNav.map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
          <p className="mt-4 mb-1 px-4 text-xs font-semibold tracking-wider text-sidebar-foreground/45 uppercase">
            Perencanaan
          </p>
          {planningNav.map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
          <p className="mt-4 mb-1 px-4 text-xs font-semibold tracking-wider text-sidebar-foreground/45 uppercase">
            Laporan
          </p>
          {reportNav.map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
          <div className="mt-4">
            <SidebarLink item={settingsNav[0]} />
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <OfflineBanner />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-36 md:px-10 md:pt-8 md:pb-10">
          {/* Keyed by path so every page plays the entry animation */}
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Floating navigation dock (mobile) with the add button in the middle */}
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-5 items-center rounded-[1.75rem] bg-card/85 px-1 shadow-elevated ring-1 ring-foreground/5 backdrop-blur-xl md:hidden"
      >
        <DockLink item={dockNav[0]} />
        <DockLink item={dockNav[1]} />
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => openForm()}
            aria-label="Catat transaksi"
            className="-mt-7 flex size-15 items-center justify-center rounded-full bg-lime text-lime-foreground shadow-[0_12px_28px_-10px_var(--lime)] ring-4 ring-background transition-transform outline-none hover:scale-105 active:scale-95 focus-visible:ring-ring"
          >
            <Plus className="size-7" strokeWidth={2.5} />
          </button>
        </div>
        <DockLink item={dockNav[2]} />
        <DockLink item={dockNav[3]} />
      </nav>

      <MemberChoicePrompt />
    </div>
  )
}
