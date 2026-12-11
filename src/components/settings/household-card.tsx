import { useState } from "react"
import { Link } from "react-router"
import { Copy, LogOut, RotateCw, Share2, Ticket, Trash, UserPlus } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDelete } from "@/components/common/confirm-delete"
import { ResponsiveSheet } from "@/components/common/responsive-sheet"
import { ErrorMessage, Loading } from "@/components/common/status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  useCreateInvite,
  useDeleteInvite,
  useHousehold,
  useHouseholdInvites,
  useHouseholdLogins,
  useLeaveHousehold,
  useRemoveLogin,
  useSetMyMember,
} from "@/hooks/use-household"
import { useMembers } from "@/hooks/use-members"
import { errorMessage } from "@/lib/error"
import { formatDate } from "@/lib/format"
import { useAuth } from "@/providers/auth-context"
import type { HouseholdInvite, HouseholdLogin, Member } from "@/types"

const NO_PROFILE = "none"

function inviteLink(code: string): string {
  return `${window.location.origin}/gabung?kode=${code}`
}

/** Profiles not linked to another login (plus `keep`, the one already chosen). */
function freeMembers(members: Member[], logins: HouseholdLogin[], keep: string | null): Member[] {
  const taken = new Set(logins.map((l) => l.member_id).filter((id): id is string => Boolean(id) && id !== keep))
  return members.filter((m) => !taken.has(m.id))
}

function InviteFlow({ members, onDone }: { members: Member[]; onDone: () => void }) {
  const create = useCreateInvite()
  const [memberId, setMemberId] = useState<string>(members[0]?.id ?? NO_PROFILE)
  const [invite, setInvite] = useState<{ code: string; expires_at: string } | null>(null)

  const submit = async () => {
    try {
      setInvite(await create.mutateAsync(memberId === NO_PROFILE ? null : memberId))
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (invite) {
    const link = inviteLink(invite.code)
    const text = `Gabung ke catatan keuangan keluarga kita di Lumbung: ${link}`
    return (
      <div className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Kirim tautan ini ke anggota keluarga. Mereka masuk atau daftar dengan email sendiri, lalu
          menekan Gabung. Berlaku sampai {formatDate(invite.expires_at.slice(0, 10))} dan hanya
          untuk satu login.
        </p>
        <div className="rounded-2xl bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Kode undangan</p>
          <p className="font-heading text-2xl font-bold tracking-widest">{invite.code}</p>
          <p className="mt-1 text-sm break-all text-muted-foreground">{link}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {typeof navigator.share === "function" && (
            <Button onClick={() => navigator.share({ text }).catch(() => undefined)}>
              <Share2 /> Bagikan
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() =>
              navigator.clipboard
                .writeText(link)
                .then(() => toast.success("Tautan disalin"))
                .catch(() => toast.error("Tidak bisa menyalin. Salin kode di atas secara manual."))
            }
          >
            <Copy /> Salin tautan
          </Button>
          <Button variant="ghost" onClick={onDone}>
            Selesai
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Anggota yang diundang punya login sendiri, tapi melihat dan mencatat di data keluarga yang
        sama. Pilih profil yang akan dipakainya untuk mencatat.
      </p>
      <Select value={memberId} onValueChange={(v) => v && setMemberId(v)}>
        <SelectTrigger className="w-full" aria-label="Profil untuk login baru">
          <SelectValue>
            {(v: string) => (v === NO_PROFILE ? "Dipilih nanti oleh anggota" : members.find((m) => m.id === v)?.name)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {members.map((m) => (
            <SelectItem key={m.id} value={m.id}>
              {m.name}
            </SelectItem>
          ))}
          <SelectItem value={NO_PROFILE}>Dipilih nanti oleh anggota</SelectItem>
        </SelectContent>
      </Select>
      <Button onClick={submit} disabled={create.isPending}>
        {create.isPending ? "Membuat undangan…" : "Buat tautan undangan"}
      </Button>
    </div>
  )
}

export function HouseholdCard() {
  const { session } = useAuth()
  const household = useHousehold()
  const logins = useHouseholdLogins()
  const { data: members = [] } = useMembers()
  const isOwner = household.data?.role === "owner"
  const invites = useHouseholdInvites(isOwner)
  const deleteInvite = useDeleteInvite()
  const setMyMember = useSetMyMember()
  const leave = useLeaveHousehold()
  const removeLogin = useRemoveLogin()

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteKey, setInviteKey] = useState(0)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [loginToRemove, setLoginToRemove] = useState<HouseholdLogin | null>(null)
  const [inviteToCancel, setInviteToCancel] = useState<HouseholdInvite | null>(null)

  const loadError = household.error ?? logins.error
  const loginList = logins.data ?? []
  const myMemberId = household.data?.memberId ?? null
  const memberName = (id: string | null) => members.find((m) => m.id === id)?.name

  const changeMyMember = async (value: string) => {
    try {
      await setMyMember.mutateAsync(value === NO_PROFILE ? null : value)
      toast.success(value === NO_PROFILE ? "Profil dipilih per perangkat" : "Profil login disimpan")
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const doLeave = async () => {
    try {
      await leave.mutateAsync()
      setConfirmLeave(false)
      toast.success("Anda kembali ke akun Anda sendiri")
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const doRemove = async () => {
    if (!loginToRemove) return
    try {
      await removeLogin.mutateAsync(loginToRemove.user_id)
      setLoginToRemove(null)
      toast.success("Login dikeluarkan dari keluarga")
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const doCancelInvite = async () => {
    if (!inviteToCancel) return
    try {
      await deleteInvite.mutateAsync(inviteToCancel.id)
      setInviteToCancel(null)
      toast.success("Undangan dibatalkan")
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Login keluarga</CardTitle>
          <CardDescription>
            Setiap anggota bisa masuk dengan email sendiri ke data keluarga yang sama, tanpa berbagi
            kata sandi. Log aktivitas lalu mencatat nama sesuai login.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadError ? (
            <div className="space-y-3">
              <ErrorMessage message={`Daftar login gagal dimuat. ${errorMessage(loadError)}`} />
              <Button
                variant="outline"
                onClick={() => {
                  void household.refetch()
                  void logins.refetch()
                }}
                disabled={household.isFetching || logins.isFetching}
              >
                <RotateCw /> {household.isFetching || logins.isFetching ? "Memuat ulang…" : "Coba lagi"}
              </Button>
            </div>
          ) : (
          <>
          {logins.isPending || household.isPending ? (
            <Loading />
          ) : loginList.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
              Belum ada login lain. Undang anggota agar mereka masuk dengan email sendiri.
            </p>
          ) : (
            <ul className="divide-y rounded-2xl bg-muted/60 px-3">
              {loginList.map((l) => {
                const isMe = l.user_id === session?.user.id
                return (
                  <li key={l.user_id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {l.email}
                        {isMe && <span className="font-normal text-muted-foreground"> (Anda)</span>}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {memberName(l.member_id) ? `Mencatat sebagai ${memberName(l.member_id)}` : "Profil dipilih per perangkat"}
                      </p>
                    </div>
                    {l.role === "owner" ? (
                      <Badge>Pemilik</Badge>
                    ) : isOwner ? (
                      <Button variant="ghost" className="h-11" onClick={() => setLoginToRemove(l)}>
                        Keluarkan
                      </Button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}

          <div className="space-y-1.5">
            <p className="text-sm font-medium">Profil untuk login Anda</p>
            <Select
              value={myMemberId ?? NO_PROFILE}
              onValueChange={(v) => v && changeMyMember(v)}
              disabled={setMyMember.isPending || household.isPending}
            >
              <SelectTrigger className="w-full" aria-label="Profil untuk login Anda">
                <SelectValue>
                  {(v: string) => (v === NO_PROFILE ? "Pilih per perangkat" : memberName(v) ?? "Profil")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {freeMembers(members, loginList, myMemberId).map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
                <SelectItem value={NO_PROFILE}>Pilih per perangkat</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Pilih "per perangkat" bila satu login masih dipakai bersama di beberapa HP.
            </p>
          </div>

          {isOwner && (invites.data?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Undangan yang belum dipakai</p>
              <ul className="divide-y rounded-2xl bg-muted/60 px-3">
                {invites.data!.map((inv) => (
                  <li key={inv.id} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-mono font-semibold">{inv.code}</span>
                      <span className="text-muted-foreground">
                        {" "}· {memberName(inv.member_id) ?? "profil dipilih nanti"} · sampai {formatDate(inv.expires_at.slice(0, 10))}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11"
                      aria-label={`Batalkan undangan ${inv.code}`}
                      onClick={() => setInviteToCancel(inv)}
                    >
                      <Trash aria-hidden className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {isOwner ? (
              <Button
                variant="outline"
                onClick={() => {
                  setInviteKey((k) => k + 1)
                  setInviteOpen(true)
                }}
              >
                <UserPlus /> Undang anggota
              </Button>
            ) : null}
            {isOwner && loginList.length <= 1 && (
              <Button variant="ghost" nativeButton={false} render={<Link to="/gabung" />}>
                <Ticket /> Punya kode undangan?
              </Button>
            )}
            {!isOwner && (
              <Button variant="ghost" onClick={() => setConfirmLeave(true)}>
                <LogOut /> Keluar dari keluarga ini
              </Button>
            )}
          </div>
          </>
          )}
        </CardContent>
      </Card>

      <ResponsiveSheet
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        title="Undang anggota"
        description="Buat tautan undangan untuk login baru."
        width="md"
      >
        <InviteFlow
          key={inviteKey}
          members={freeMembers(members, loginList, null)}
          onDone={() => setInviteOpen(false)}
        />
      </ResponsiveSheet>

      <ConfirmDelete
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Keluar dari keluarga ini?"
        description="Anda kembali ke akun Anda sendiri dan tidak lagi melihat data keluarga ini. Untuk bergabung lagi perlu undangan baru."
        onConfirm={doLeave}
        pending={leave.isPending}
        actionLabel="Ya, keluar"
        pendingLabel="Memproses…"
      />
      <ConfirmDelete
        open={loginToRemove !== null}
        onOpenChange={(o) => !o && setLoginToRemove(null)}
        title="Keluarkan login ini?"
        description={`${loginToRemove?.email ?? ""} tidak lagi bisa melihat atau mencatat data keluarga. Catatan yang sudah dibuatnya tetap ada.`}
        onConfirm={doRemove}
        pending={removeLogin.isPending}
        actionLabel="Ya, keluarkan"
        pendingLabel="Memproses…"
      />
      <ConfirmDelete
        open={inviteToCancel !== null}
        onOpenChange={(o) => !o && setInviteToCancel(null)}
        title="Batalkan undangan ini?"
        description={`Kode ${inviteToCancel?.code ?? ""} tidak bisa dipakai lagi. Bila sudah terkirim, orang itu perlu undangan baru.`}
        onConfirm={doCancelInvite}
        pending={deleteInvite.isPending}
        actionLabel="Ya, batalkan"
        pendingLabel="Membatalkan…"
      />
    </>
  )
}
