import { cronJobs } from "convex/server"
import { internal } from "./_generated/api"

const crons = cronJobs()

crons.cron("delete unused files", "0 9 * * *", internal.storageCleanup.deleteUnused, {})
crons.cron("store daily analytics", "10 0 * * *", internal.analytics.rollUp, {})

export default crons
