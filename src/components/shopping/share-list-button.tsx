import { Link2, MessageCircle, Share2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { ShoppingList } from "@/types"

/**
 * Sends a link to this list. It opens only for logins of the same household;
 * other accounts are told that the list was not found.
 */
export function ShareListButton({ list }: { list: ShoppingList }) {
  const link = `${window.location.origin}/belanja/${list.id}`
  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(`Daftar belanja "${list.title}" di Lumbung: ${link}`)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      toast.success("Tautan daftar belanja disalin")
    } catch {
      toast.error(`Tidak bisa menyalin. Kirim alamat ini: ${link}`)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <Share2 aria-hidden /> Bagikan
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-52 rounded-2xl p-1.5">
        <DropdownMenuItem
          className="h-11 gap-2.5 px-2"
          render={<a href={whatsAppUrl} target="_blank" rel="noopener noreferrer" />}
        >
          <MessageCircle aria-hidden /> WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem className="h-11 gap-2.5 px-2" onClick={copy}>
          <Link2 aria-hidden /> Salin tautan
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
