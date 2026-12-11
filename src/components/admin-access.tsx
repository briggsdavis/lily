"use client"

import { TrashIcon } from "@phosphor-icons/react"
import { useMutation, useQuery } from "convex/react"
import { useState } from "react"
import { api } from "#/_generated/api"
import { AdminButton, AdminHeader, adminInput } from "@/components/admin-ui"

type Role = "super" | "admin"

const ROLE_LABEL: Record<Role, string> = { super: "Super admin", admin: "Admin" }

export function AdminAccess() {
  const me = useQuery(api.access.me)
  const rows = useQuery(api.access.list)
  const add = useMutation(api.access.add)
  const remove = useMutation(api.access.remove)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<Role>("admin")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await fn()
      return true
    } catch (err) {
      const data = (err as { data?: unknown }).data
      setError(typeof data === "string" ? data : "Something went wrong. Try again.")
      return false
    } finally {
      setBusy(false)
    }
  }

  if (me === undefined || rows === undefined) return <p className="text-sm">Loading...</p>
  if (!me || me.role === "admin")
    return <p className="text-sm">You don't have access to this page.</p>

  return (
    <div>
      <AdminHeader eyebrow="" title="Access" />
      <p className="-mt-4 mb-6 max-w-2xl text-sm text-deep-brown/65">
        Approve an email so that person can create an admin account. Super admins can also approve
        other admins.
      </p>
      <form
        className="flex flex-col gap-3 rounded-2xl border border-deep-brown/10 bg-white p-5 shadow-sm sm:flex-row sm:items-end"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await run(() => add({ email, role }))) setEmail("")
        }}
      >
        <label className="block flex-1">
          <span className="mb-2 block text-xs font-semibold uppercase">Email</span>
          <input
            className={adminInput}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            required
            type="email"
            value={email}
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase">Role</span>
          <select
            className={adminInput}
            onChange={(event) => setRole(event.target.value as Role)}
            value={role}
          >
            <option value="admin">Admin</option>
            <option value="super">Super admin</option>
          </select>
        </label>
        <AdminButton disabled={busy || !email} type="submit">
          Add access
        </AdminButton>
      </form>
      {error && <p className="mt-3 text-sm text-red-800">{error}</p>}
      {rows.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-deep-brown/20 p-8 text-center text-sm text-deep-brown/60">
          {me.role === "master" ? "No one has access yet." : "You haven't added anyone yet."}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-deep-brown/10 rounded-2xl border border-deep-brown/10 bg-white shadow-sm">
          {rows.map((row) => (
            <li className="flex items-center gap-3 px-5 py-3.5 text-sm" key={row._id}>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{row.email}</p>
                {me.role === "master" && (
                  <p className="truncate text-xs text-deep-brown/55">Added by {row.addedBy}</p>
                )}
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  row.role === "super"
                    ? "bg-wine/10 text-wine"
                    : "bg-deep-brown/5 text-deep-brown/70"
                }`}
              >
                {ROLE_LABEL[row.role]}
              </span>
              {row.canRemove ? (
                <button
                  aria-label="Remove access"
                  className="grid size-9 place-items-center rounded-lg text-deep-brown/55 transition-colors hover:bg-red-50 hover:text-red-800"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Remove access for ${row.email}? They'll be signed out.`)) {
                      void run(() => remove({ id: row._id }))
                    }
                  }}
                  title="Remove access"
                  type="button"
                >
                  <TrashIcon className="size-4" />
                </button>
              ) : (
                <span className="size-9" />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
