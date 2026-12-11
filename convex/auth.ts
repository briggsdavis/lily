import { Password } from "@convex-dev/auth/providers/Password"
import { convexAuth } from "@convex-dev/auth/server"
import type { QueryCtx } from "./_generated/server"
import { ADMIN_ACCESS_DENIED, isAllowedAdminEmail, normalizeEmail } from "./adminAccess"

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        if (typeof params.email !== "string") {
          throw new Error("Email is required")
        }
        return { email: normalizeEmail(params.email) }
      },
    }),
  ],
  callbacks: {
    async afterUserCreatedOrUpdated(ctx, { profile }) {
      if (!(await isAllowedAdminEmail(ctx as unknown as QueryCtx, profile.email ?? ""))) {
        throw new Error(ADMIN_ACCESS_DENIED)
      }
    },
    async beforeSessionCreation(ctx, { userId }) {
      const queryCtx = ctx as unknown as QueryCtx
      const user = await queryCtx.db.get("users", userId)
      if (!(await isAllowedAdminEmail(queryCtx, user?.email ?? ""))) {
        throw new Error(ADMIN_ACCESS_DENIED)
      }
    },
  },
})
