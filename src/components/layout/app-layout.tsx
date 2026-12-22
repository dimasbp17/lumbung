import { useEffect } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router"
import { Plus } from "lucide-react"

import { Logo } from "@/components/layout/logo"
import { TopBar } from "@/components/layout/top-bar"
import { MemberChoicePrompt } from "@/components/members/member-choice-prompt"
import { OfflineBanner } from "@/components/pwa/offline-banner"
import { Button } from "@/components/ui/button"
import { useLookups } from "@/hooks/use-lookups"
import { dockNav, mainNav, morePaths, navSections, settingsNav, type NavItem } from "@/lib/navigation"
import { takePendingInvite } from "@/lib/invite"
import { cn } from "@/lib/utils"
import { useTransactionForm } from "@/providers/transaction-form-context"

function isActivePath(pathname: string, item: NavItem): boolean {
  if (item.to === "/lainnya") return morePaths.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

function TabLink({ item }: { item: NavItem }) {
  const { pathname } = useLocation()
  const active = isActivePath(pathname, item)
  const Icon = item.icon
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-16 flex-col items-center justify-center gap-1 rounded-lg text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        active ? "font-semibold text-primary" : "font-medium text-muted-foreground hover:text-foreground"
      )}
    >
      <Icon className="size-6" strokeWidth={active ? 2.4 : 1.9} aria-hidden />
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
          "flex h-9 shrink-0 items-center gap-3 rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring pointer-coarse:h-11",
          isActive
            ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
            : "text-sidebar-foreground/80 hover:bg-muted hover:text-sidebar-foreground"
        )
      }
    >
      <Icon className="size-4.5 shrink-0" aria-hidden />
      {item.label}
    </NavLink>
  )
}

export function AppLayout() {
  const { openForm } = useTransactionForm()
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
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-5 border-r border-sidebar-border bg-sidebar px-4 pt-5 text-sidebar-foreground md:flex">
        <Link
          to="/beranda"
          className="flex items-center gap-3 rounded-lg px-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <Logo className="size-9" />
          <span className="font-heading text-lg font-bold tracking-tight">Lumbung</span>
        </Link>
        <Button variant="lime" size="lg" onClick={() => openForm()} className="w-full">
          <Plus className="size-5" strokeWidth={2.5} /> Catat transaksi
        </Button>
        {/* Scrolls on short screens */}
        <nav
          aria-label="Menu utama"
          className="scrollbar-subtle -mx-2 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pt-0.5 pb-5"
        >
          {mainNav.map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
          {navSections.map((section) => (
            <div key={section.title} role="group" aria-label={section.title} className="mt-4 flex flex-col gap-0.5">
              <p aria-hidden className="px-3 pb-1 text-xs text-muted-foreground">
                {section.title}
              </p>
              {section.items.map((item) => (
                <SidebarLink key={item.to} item={item} />
              ))}
            </div>
          ))}
          <div className="mt-4 border-t border-sidebar-border pt-3">
            <SidebarLink item={settingsNav[0]} />
          </div>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <OfflineBanner />
        <main className="w-full flex-1 px-4 pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 md:pt-4 md:pb-10 lg:px-8 xl:px-10">
          <Outlet />
        </main>
      </div>

      {/* Tab bar (mobile): attached to the edge, with the add button in the middle */}
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <TabLink item={dockNav[0]} />
        <TabLink item={dockNav[1]} />
        <button
          type="button"
          onClick={() => openForm()}
          aria-label="Catat transaksi"
          className="group flex h-16 items-center justify-center outline-none"
        >
          <span className="flex h-12 w-14 items-center justify-center rounded-2xl bg-lime text-lime-foreground transition-[filter] group-hover:brightness-95 group-focus-visible:ring-3 group-focus-visible:ring-ring group-active:brightness-90">
            <Plus className="size-6.5" strokeWidth={2.5} aria-hidden />
          </span>
        </button>
        <TabLink item={dockNav[2]} />
        <TabLink item={dockNav[3]} />
      </nav>

      <MemberChoicePrompt />
    </div>
  )
}
