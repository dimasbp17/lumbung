import type { ReactNode } from "react"
import { ArrowLeft, Download } from "lucide-react"

import { AnimatedLogo } from "@/components/common/animated-logo"
import { HarvestBanner, HarvestScene } from "@/components/landing/harvest-scene"
import { USER_GUIDE_FILE_NAME, USER_GUIDE_URL } from "@/lib/user-guide"

/** Same promise as the landing page headline. */
const PROMISE = "Catat uang keluarga berdua, dari gajian ke gajian"

interface AuthLayoutProps {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}

/**
 * Sign-in, sign-up and password pages. Desktop: an ink panel on the left and
 * the form on the right. Phone: a compact ink banner above the form.
 * Uses a plain <a> (not <Link>) because the "not configured" page renders
 * this layout outside the router.
 */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-svh flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:p-3">
      {/* Ink panel (desktop): text on top, the harvest scene below. The logo builds itself once and then rests. */}
      <header className="relative isolate hidden flex-col gap-12 overflow-hidden rounded-[2rem] bg-ink p-10 pb-64 text-ink-foreground lg:flex xl:p-12 xl:pb-64">
        <HarvestScene layout="panel" className="-z-10" />
        <a href="/" className="flex w-fit items-center gap-3">
          <AnimatedLogo variant="intro" swayCount={0} className="size-11" />
          <span className="font-heading text-2xl font-bold tracking-tight">Lumbung</span>
        </a>

        <div className="space-y-6">
          <p className="max-w-md font-heading text-4xl leading-[1.1] font-bold tracking-tight text-balance xl:text-5xl">
            {PROMISE}
          </p>
          <a
            href={USER_GUIDE_URL}
            download={USER_GUIDE_FILE_NAME}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-white underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-lime"
          >
            <Download className="size-4" /> Butuh bantuan? Unduh buku panduan (PDF)
          </a>
        </div>
      </header>

      {/* Ink banner (phone and tablet) */}
      <header className="relative isolate overflow-hidden rounded-b-[2rem] bg-ink px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-16 text-ink-foreground lg:hidden">
        <HarvestBanner className="-z-10" />
        <a href="/" className="flex w-fit items-center gap-2.5">
          <AnimatedLogo variant="intro" swayCount={0} className="size-10" />
          <span className="font-heading text-xl font-bold tracking-tight">Lumbung</span>
        </a>
        <p className="mt-5 mr-28 max-w-xs font-heading text-xl leading-tight font-bold tracking-tight sm:max-w-md">
          {PROMISE}
        </p>
      </header>

      {/* Form side */}
      <main className="relative flex flex-1 flex-col lg:min-h-0">
        <a
          href="/"
          className="absolute top-6 right-6 hidden min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:inline-flex"
        >
          <ArrowLeft className="size-4" /> Halaman depan
        </a>

        <div className="flex flex-1 flex-col items-center px-4 pb-10 lg:justify-center lg:px-10 lg:pb-0">
          <div className="relative -mt-8 w-full max-w-sm rounded-[1.75rem] bg-card p-6 shadow-elevated ring-1 ring-foreground/5 sm:p-7 lg:mt-0 lg:max-w-md lg:bg-transparent lg:p-0 lg:shadow-none lg:ring-0">
            <div className="mb-6 space-y-2">
              <h1 className="text-[1.75rem] leading-tight font-bold lg:text-4xl">{title}</h1>
              {description && <p className="text-sm text-muted-foreground lg:text-base">{description}</p>}
            </div>
            {children}
          </div>
          {footer && <div className="mt-6 text-center text-sm">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
