import type { QueryCtx } from "./_generated/server"
import { normalizeEmail, roleForEmail } from "./access"

export const ADMIN_ACCESS_DENIED = "ADMIN_ACCESS_DENIED"

export { normalizeEmail }

export async function isAllowedAdminEmail(ctx: QueryCtx, email: string) {
  return (await roleForEmail(ctx, email)) !== null
}
