import { v } from "convex/values"
import { internal } from "./_generated/api"
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type QueryCtx,
} from "./_generated/server"
import { requireAdmin } from "./adminGuard"

const DAY = 86_400_000
const ROLLUP_PAGE_SIZE = 4000
// Keeps the dashboard inside Convex's query limits on an extreme traffic day.
// The nightly rollup reads every row, so the stored totals are still exact.
const LIVE_LIMIT = 10_000

type Visit = { path: string; sessionId: string }

// Days are UTC, the time zone Convex functions run in.
function dayStart(timestamp: number) {
  return Math.floor(timestamp / DAY) * DAY
}

function createTally() {
  const sessions = new Set<string>()
  const totals = { eventViews: 0, menuViews: 0, pageViews: 0 }
  return {
    add({ path, sessionId }: Visit) {
      totals.pageViews++
      if (path.startsWith("/events")) totals.eventViews++
      if (path.startsWith("/menu")) totals.menuViews++
      sessions.add(sessionId)
    },
    result: () => ({ ...totals, uniqueVisitors: sessions.size }),
  }
}

function latestDay(ctx: QueryCtx) {
  return ctx.db.query("analyticsDays").withIndex("by_start").order("desc").first()
}

export const trackPageView = mutation({
  args: { path: v.string(), sessionId: v.string() },
  handler: async (ctx, args) =>
    ctx.db.insert("analyticsEvents", { ...args, timestamp: Date.now() }),
})

export const nextUnstoredDay = internalQuery({
  args: {},
  handler: async (ctx) => {
    const latest = await latestDay(ctx)
    if (latest) return latest.start + DAY
    const first = await ctx.db.query("analyticsEvents").withIndex("by_timestamp").first()
    return first ? dayStart(first.timestamp) : null
  },
})

export const visitsPage = internalQuery({
  args: { cursor: v.union(v.string(), v.null()), start: v.number() },
  handler: async (ctx, { cursor, start }) => {
    const result = await ctx.db
      .query("analyticsEvents")
      .withIndex("by_timestamp", (q) => q.gte("timestamp", start).lt("timestamp", start + DAY))
      .paginate({ cursor, numItems: ROLLUP_PAGE_SIZE })
    return {
      cursor: result.continueCursor,
      isDone: result.isDone,
      visits: result.page.map(({ path, sessionId }) => ({ path, sessionId })),
    }
  },
})

export const storeDay = internalMutation({
  args: {
    eventViews: v.number(),
    menuViews: v.number(),
    pageViews: v.number(),
    start: v.number(),
    uniqueVisitors: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("analyticsDays")
      .withIndex("by_start", (q) => q.eq("start", args.start))
      .unique()
    if (existing) await ctx.db.replace("analyticsDays", existing._id, args)
    else await ctx.db.insert("analyticsDays", args)
    return null
  },
})

// Stores totals for every finished day that has none yet. The first run fills in
// all history, and later runs catch up on any missed nights.
export const rollUp = internalAction({
  args: {},
  handler: async (ctx): Promise<{ daysStored: number }> => {
    const first: number | null = await ctx.runQuery(internal.analytics.nextUnstoredDay, {})
    const today = dayStart(Date.now())
    let daysStored = 0
    if (first === null) return { daysStored }
    // Sequential, so an interrupted run resumes from the last stored day.
    for (let start = first; start < today; start += DAY) {
      const tally = createTally()
      let cursor: string | null = null
      let isDone = false
      while (!isDone) {
        const page: { cursor: string; isDone: boolean; visits: Visit[] } =
          // oxlint-disable-next-line no-await-in-loop
          await ctx.runQuery(internal.analytics.visitsPage, { cursor, start })
        for (const visit of page.visits) tally.add(visit)
        cursor = page.cursor
        isDone = page.isDone
      }
      // oxlint-disable-next-line no-await-in-loop
      await ctx.runMutation(internal.analytics.storeDay, { ...tally.result(), start })
      daysStored++
    }
    return { daysStored }
  },
})

async function inquiriesSince(
  ctx: QueryCtx,
  table: "contactInquiries" | "cateringInquiries",
  since: number,
) {
  const groups = await Promise.all(
    [false, true].map((archived) =>
      ctx.db
        .query(table)
        .withIndex("by_archived_created", (q) => q.eq("archived", archived).gte("createdAt", since))
        .collect(),
    ),
  )
  return groups.flat()
}

async function countNew(ctx: QueryCtx, table: "contactInquiries" | "cateringInquiries") {
  const unread = await ctx.db
    .query(table)
    .withIndex("by_read_created", (q) => q.eq("read", false))
    .collect()
  return unread.filter((item) => !item.archived).length
}

export const dashboard = query({
  args: { days: v.union(v.literal(7), v.literal(30), v.literal(90), v.literal(180)) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const today = dayStart(Date.now())
    const since = today - (args.days - 1) * DAY
    const latest = await latestDay(ctx)
    // Count today live, plus yesterday until the nightly rollup has stored it.
    const liveFrom = latest && latest.start >= today - DAY ? today : today - DAY

    const [stored, live, contact, catering, newContact, newCatering] = await Promise.all([
      ctx.db
        .query("analyticsDays")
        .withIndex("by_start", (q) => q.gte("start", since))
        .take(args.days),
      ctx.db
        .query("analyticsEvents")
        .withIndex("by_timestamp", (q) => q.gte("timestamp", liveFrom))
        .order("desc")
        .take(LIVE_LIMIT),
      inquiriesSince(ctx, "contactInquiries", since),
      inquiriesSince(ctx, "cateringInquiries", since),
      countNew(ctx, "contactInquiries"),
      countNew(ctx, "cateringInquiries"),
    ])

    const visitsByDay = new Map(stored.map((day) => [day.start, day]))
    const liveTallies = new Map<number, ReturnType<typeof createTally>>()
    for (const visit of live) {
      const start = dayStart(visit.timestamp)
      const tally = liveTallies.get(start) ?? createTally()
      tally.add(visit)
      liveTallies.set(start, tally)
    }
    const inquiriesByDay = new Map<number, number>()
    for (const { createdAt } of [...contact, ...catering]) {
      const start = dayStart(createdAt)
      inquiriesByDay.set(start, (inquiriesByDay.get(start) ?? 0) + 1)
    }

    // Unique visitors are summed per day, so a session spanning midnight counts twice.
    const metrics = { eventViews: 0, inquiries: 0, menuViews: 0, pageViews: 0, uniqueVisitors: 0 }
    const points = Array.from({ length: args.days }, (_, index) => {
      const start = since + index * DAY
      const visits = liveTallies.get(start)?.result() ?? visitsByDay.get(start)
      const point = {
        date: new Date(start).toISOString().slice(0, 10),
        eventViews: visits?.eventViews ?? 0,
        inquiries: inquiriesByDay.get(start) ?? 0,
        menuViews: visits?.menuViews ?? 0,
        pageViews: visits?.pageViews ?? 0,
        uniqueVisitors: visits?.uniqueVisitors ?? 0,
      }
      metrics.eventViews += point.eventViews
      metrics.inquiries += point.inquiries
      metrics.menuViews += point.menuViews
      metrics.pageViews += point.pageViews
      metrics.uniqueVisitors += point.uniqueVisitors
      return point
    })
    return { metrics, newCatering, newContact, points }
  },
})
