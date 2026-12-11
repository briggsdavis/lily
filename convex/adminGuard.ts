import type { MutationCtx, QueryCtx } from "./_generated/server"
import { getAccess } from "./access"
import { ADMIN_ACCESS_DENIED } from "./adminAccess"

export async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const access = await getAccess(ctx)
  if (!access) throw new Error(ADMIN_ACCESS_DENIED)
  return access.email
}
