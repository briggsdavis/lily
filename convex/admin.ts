import { getAuthUserId } from "@convex-dev/auth/server"
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { isAllowedAdminEmail } from "./adminAccess"

export const viewer = query({
  args: {},
  returns: v.union(v.object({ email: v.string() }), v.null()),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    if (userId === null) {
      return null
    }

    const user = await ctx.db.get("users", userId)
    if (user?.email === undefined || !isAllowedAdminEmail(user.email)) {
      return null
    }

    return { email: user.email }
  },
})

// Mutation (not query) so it can remove auth records left behind when a user
// document is deleted directly (e.g. from the Convex dashboard). Without this,
// the orphaned authAccounts row blocks signing up again with the same email.
export const signupStatus = mutation({
  args: { email: v.string() },
  returns: v.union(v.literal("available"), v.literal("denied"), v.literal("existing")),
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase()
    if (!isAllowedAdminEmail(email)) return "denied"

    const account = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", email),
      )
      .unique()
    if (account === null) return "available"

    const user = await ctx.db.get("users", account.userId)
    if (user !== null) return "existing"

    const codes = await ctx.db
      .query("authVerificationCodes")
      .withIndex("accountId", (q) => q.eq("accountId", account._id))
      .collect()
    for (const code of codes) await ctx.db.delete("authVerificationCodes", code._id)

    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", account.userId))
      .collect()
    for (const session of sessions) {
      const tokens = await ctx.db
        .query("authRefreshTokens")
        .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
        .collect()
      for (const token of tokens) await ctx.db.delete("authRefreshTokens", token._id)
      await ctx.db.delete("authSessions", session._id)
    }

    await ctx.db.delete("authAccounts", account._id)
    return "available"
  },
})
