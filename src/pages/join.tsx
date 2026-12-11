import { useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router"
import { Users } from "lucide-react"
import { toast } from "sonner"

import { Field } from "@/components/common/field"
import { EmptyState, ErrorMessage, Loading } from "@/components/common/status"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useAcceptInvite, useHousehold, useInvitePreview } from "@/hooks/use-household"
import { errorMessage } from "@/lib/error"

/** "Suami, Istri, dan Adik" */
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ""
  return `${names.slice(0, -1).join(", ")} dan ${names[names.length - 1]}`
}

function CodeForm() {
  const [, setParams] = useSearchParams()
  const [code, setCode] = useState("")
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.trim()) setParams({ kode: code.trim().toUpperCase() })
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Masukkan kode undangan</CardTitle>
        <CardDescription>Kode 10 karakter dari pemilik akun keluarga.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3">
          <Field label="Kode undangan" htmlFor="invite-code">
            <Input
              id="invite-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              className="h-12 font-mono text-lg tracking-widest uppercase"
            />
          </Field>
          <Button type="submit" size="lg" disabled={!code.trim()}>
            Lanjut
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

/** Opened from an invite link: shows whose family it is, then joins it. */
export function JoinPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const code = (params.get("kode") ?? "").trim().toUpperCase()
  const preview = useInvitePreview(code)
  const household = useHousehold()
  const accept = useAcceptInvite()

  if (!code) return <CodeForm />
  if (preview.isPending) return <Loading />
  if (preview.error) return <ErrorMessage message={errorMessage(preview.error)} />

  const invite = preview.data
  if (!invite) {
    return (
      <EmptyState
        icon={Users}
        title="Kode undangan tidak berlaku"
        description="Kode ini salah, sudah dipakai, atau lewat 7 hari. Minta tautan baru kepada pemilik akun keluarga."
        className="surface"
      />
    )
  }
  if (invite.own_household) {
    return (
      <EmptyState
        icon={Users}
        title="Ini undangan dari akun Anda sendiri"
        description="Kirim tautannya ke anggota keluarga, lalu mereka membukanya setelah masuk dengan email sendiri."
        className="surface"
      />
    )
  }

  const join = async () => {
    try {
      await accept.mutateAsync(code)
      toast.success("Berhasil bergabung. Selamat datang!")
      navigate("/beranda", { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gabung ke akun keluarga</CardTitle>
        <CardDescription>
          Keluarga ini punya profil {listNames(invite.members)}.
          {invite.member_name
            ? ` Anda akan mencatat sebagai ${invite.member_name}.`
            : " Anda bisa memilih profil setelah bergabung."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Setelah bergabung, Anda melihat dan mencatat di data keluarga ini dengan login Anda sendiri.
          {household.data?.role === "owner" &&
            " Catatan di akun Anda sendiri tidak dihapus, hanya tidak terlihat selama Anda bergabung."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="lg" onClick={join} disabled={accept.isPending}>
            {accept.isPending ? "Bergabung…" : "Gabung"}
          </Button>
          <Button size="lg" variant="ghost" onClick={() => navigate("/beranda")}>
            Nanti saja
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
