import assert from "node:assert/strict"
import { test } from "node:test"
import { convexTest } from "convex-test"
import { api, internal } from "../convex/_generated/api"
import schema from "../convex/schema"

const modules = {
  "../convex/analytics.ts": () => import("../convex/analytics"),
  "../convex/_generated/server.js": () => import("../convex/_generated/server.js"),
}
const DAY = 86_400_000
const today = () => Math.floor(Date.now() / DAY) * DAY

async function setup() {
  const t = convexTest(schema, modules)
  const userId = await t.run(async (ctx) => {
    await ctx.db.insert("adminAccess", {
      email: "admin@example.com",
      role: "admin",
      addedBy: "test@example.com",
    })
    return ctx.db.insert("users", { email: "admin@example.com" })
  })
  const visit = (daysAgo: number, path: string, sessionId: string) =>
    t.run((ctx) =>
      ctx.db.insert("analyticsEvents", { path, sessionId, timestamp: today() - daysAgo * DAY }),
    )
  return { t, admin: t.withIdentity({ subject: `${userId}|session` }), visit }
}

test("the dashboard requires admin access", async () => {
  const { t } = await setup()
  await assert.rejects(() => t.query(api.analytics.dashboard, { days: 7 }), /ADMIN_ACCESS_DENIED/)
})

test("rollup fills history once and the dashboard adds today's visits", async () => {
  const { t, admin, visit } = await setup()
  await visit(100, "/", "old")
  await visit(89, "/menu/dinner", "a")
  await visit(3, "/events", "b")
  await visit(3, "/", "b")
  await visit(1, "/", "c")
  await visit(0, "/menu", "d")

  // Yesterday is counted live until it has been stored.
  const before = await admin.query(api.analytics.dashboard, { days: 90 })
  assert.equal(before.metrics.pageViews, 2)

  assert.deepEqual(await t.action(internal.analytics.rollUp, {}), { daysStored: 100 })
  assert.deepEqual(await t.action(internal.analytics.rollUp, {}), { daysStored: 0 })

  const { metrics, points } = await admin.query(api.analytics.dashboard, { days: 90 })
  assert.deepEqual(metrics, {
    eventViews: 1,
    inquiries: 0,
    menuViews: 2,
    pageViews: 5,
    uniqueVisitors: 4,
  })
  assert.equal(points.length, 90)
  assert.equal(points[0].menuViews, 1)
  assert.equal(points[86].pageViews, 2)
  assert.equal(points[86].uniqueVisitors, 1)
  assert.equal(points[89].date, new Date(today()).toISOString().slice(0, 10))
  assert.equal(points[89].pageViews, 1)
})

test("rollup counts every visit on days larger than one page", async () => {
  const { t, admin } = await setup()
  await t.run(async (ctx) => {
    for (let index = 0; index < 4500; index++)
      // oxlint-disable-next-line no-await-in-loop
      await ctx.db.insert("analyticsEvents", {
        path: "/",
        sessionId: `s${index % 1500}`,
        timestamp: today() - 2 * DAY + index,
      })
  })
  await t.action(internal.analytics.rollUp, {})
  const { metrics } = await admin.query(api.analytics.dashboard, { days: 7 })
  assert.equal(metrics.pageViews, 4500)
  assert.equal(metrics.uniqueVisitors, 1500)
})

test("inquiries include archived ones, and only unread active ones are new", async () => {
  const { t, admin } = await setup()
  const inquiry = {
    archived: false,
    createdAt: today(),
    email: "guest@example.com",
    name: "Guest",
    phone: "555",
    read: false,
    reason: "general" as const,
  }
  await t.run(async (ctx) => {
    await ctx.db.insert("contactInquiries", inquiry)
    await ctx.db.insert("contactInquiries", { ...inquiry, archived: true })
    await ctx.db.insert("contactInquiries", { ...inquiry, read: true })
    await ctx.db.insert("contactInquiries", { ...inquiry, createdAt: today() - 60 * DAY })
  })
  const data = await admin.query(api.analytics.dashboard, { days: 7 })
  assert.equal(data.metrics.inquiries, 3)
  assert.equal(data.newContact, 2)
})
