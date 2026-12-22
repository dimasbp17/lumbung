import { Link } from "react-router"
import { ChevronRight } from "lucide-react"

import { navSections, settingsNav, type NavItem } from "@/lib/navigation"

function MenuRow({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <li>
      <Link
        to={item.to}
        className="flex min-h-16 items-center gap-4 px-4 py-2.5 transition-colors outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <Icon className="size-5.5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{item.label}</span>
          {item.description && <span className="block text-sm text-muted-foreground">{item.description}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  )
}

/** Menu of every feature that doesn't fit in the mobile tab bar. */
export function MorePage() {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {[...navSections, { title: "Pengaturan", items: settingsNav }].map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="px-1 text-base font-semibold">{section.title}</h2>
          <ul className="surface divide-y overflow-hidden">
            {section.items.map((item) => (
              <MenuRow key={item.to} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
