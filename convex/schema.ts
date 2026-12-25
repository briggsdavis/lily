import { authTables } from "@convex-dev/auth/server"
import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import { announcementFields, popupFields } from "./marketingModel"

const menuItem = v.object({
  description: v.string(),
  key: v.string(),
  price: v.string(),
  title: v.string(),
})

const menuSection = v.object({
  backgroundColor: v.union(
    v.literal("cream"),
    v.literal("espresso"),
    v.literal("mauve"),
    v.literal("dark-maroon"),
    v.literal("deep-brown"),
  ),
  image: v.string(),
  imageAlt: v.string(),
  imageSide: v.union(v.literal("left"), v.literal("right")),
  items: v.array(menuItem),
  key: v.string(),
  title: v.string(),
})

export default defineSchema({
  ...authTables,
  adminAccess: defineTable({
    email: v.string(),
    role: v.union(v.literal("super"), v.literal("admin")),
    addedBy: v.string(),
  })
    .index("by_email", ["email"])
    .index("by_addedBy", ["addedBy"]),
  announcements: defineTable({ ...announcementFields, updatedAt: v.number() }).index("by_active", [
    "active",
  ]),
  popups: defineTable({ ...popupFields, updatedAt: v.number() }).index("by_active", ["active"]),
  marketingEmails: defineTable({
    popupId: v.id("popups"),
    popupTitle: v.string(),
    email: v.string(),
  }).index("by_popupId_and_email", ["popupId", "email"]),
  pageVisibility: defineTable({ path: v.string(), enabled: v.boolean() }).index("by_path", [
    "path",
  ]),
  pageDocuments: defineTable({
    page: v.union(v.literal("home"), v.literal("about")),
    fields: v.record(v.string(), v.string()),
    revision: v.number(),
  }).index("by_page", ["page"]),
  pageColors: defineTable({ hex: v.string() }).index("by_hex", ["hex"]),
  pageMedia: defineTable({
    key: v.string(),
    storageId: v.id("_storage"),
    kind: v.union(v.literal("image"), v.literal("video")),
  }).index("by_key", ["key"]),
  analyticsEvents: defineTable({
    path: v.string(),
    sessionId: v.string(),
    timestamp: v.number(),
  }).index("by_timestamp", ["timestamp"]),
  // One row of totals per finished UTC day, written by analytics.rollUp.
  analyticsDays: defineTable({
    eventViews: v.number(),
    menuViews: v.number(),
    pageViews: v.number(),
    start: v.number(),
    uniqueVisitors: v.number(),
  }).index("by_start", ["start"]),
  cateringInquiries: defineTable({
    archived: v.boolean(),
    createdAt: v.number(),
    deliveryAddress: v.optional(v.string()),
    dietaryNotes: v.optional(v.string()),
    dietaryRestrictions: v.array(v.string()),
    email: v.string(),
    eventDate: v.string(),
    // "delivery" and "pickup" are kept for inquiries sent before the on site/off site change.
    fulfillment: v.union(
      v.literal("onsite"),
      v.literal("offsite"),
      v.literal("delivery"),
      v.literal("pickup"),
    ),
    fullName: v.string(),
    guestCount: v.number(),
    menuSelection: v.string(),
    occasion: v.optional(v.string()),
    phone: v.string(),
    read: v.boolean(),
    serviceTime: v.string(),
    specialInstructions: v.optional(v.string()),
  })
    .index("by_archived_created", ["archived", "createdAt"])
    .index("by_read_created", ["read", "createdAt"]),
  contactInquiries: defineTable({
    archived: v.boolean(),
    createdAt: v.number(),
    date: v.optional(v.string()),
    email: v.string(),
    guests: v.optional(v.number()),
    message: v.optional(v.string()),
    name: v.string(),
    phone: v.string(),
    read: v.boolean(),
    reason: v.union(v.literal("reservation"), v.literal("events"), v.literal("general")),
    specialRequests: v.optional(v.string()),
    time: v.optional(v.string()),
  })
    .index("by_archived_created", ["archived", "createdAt"])
    .index("by_read_created", ["read", "createdAt"]),
  events: defineTable({
    active: v.boolean(),
    archived: v.boolean(),
    buttonLabel: v.optional(v.string()),
    buttonLink: v.optional(v.string()),
    date: v.string(),
    description: v.string(),
    leftImage: v.string(),
    leftImageAlt: v.string(),
    recurrence: v.union(v.literal("none"), v.literal("weekly"), v.literal("monthly")),
    rightImage: v.string(),
    rightImageAlt: v.string(),
    time: v.string(),
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_archived_date", ["archived", "date"])
    .index("by_active_date", ["active", "date"]),
  menuPages: defineTable({
    archived: v.boolean(),
    description: v.string(),
    heroImage: v.string(),
    heroImageAlt: v.string(),
    order: v.number(),
    sections: v.array(menuSection),
    slug: v.string(),
    title: v.string(),
    updatedAt: v.number(),
  })
    .index("by_archived_order", ["archived", "order"])
    .index("by_slug", ["slug"]),
})
