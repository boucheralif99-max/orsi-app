// Schema for «عرسي» — Algerian wedding planner.
// All rows are the bride's own entries; nothing is seeded with invented
// businesses or records. Analytics events are anonymous usage statistics
// (visitor id + section/feature labels only), gated by an in-app consent.

import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const createdAt = integer("created_at", { mode: "timestamp_ms" })
  .notNull()
  .$defaultFn(() => new Date());

/** Single-row bride profile (id = 1). */
export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  brideName: text("bride_name").notNull().default(""),
  groomName: text("groom_name").notNull().default(""),
  weddingDate: text("wedding_date").notNull().default(""), // YYYY-MM-DD
  wilaya: text("wilaya").notNull().default(""),
  totalBudget: integer("total_budget").notNull().default(0), // DZD
  guestCount: integer("guest_count").notNull().default(0),
  taste: text("taste").notNull().default(""), // preferred music genres, comma list
  createdAt,
});

/** Budget categories with their share (%) of the total budget. */
export const budgetCategories = sqliteTable("budget_categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  percent: real("percent").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt,
});

/** Individual expenses charged against a budget category. */
export const expenses = sqliteTable("expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull(),
  label: text("label").notNull(),
  amount: integer("amount").notNull(), // DZD
  spentOn: text("spent_on").notNull().default(""), // YYYY-MM-DD
  createdAt,
});

/** Vendors the bride saved herself (directory by wilaya). */
export const vendors = sqliteTable("vendors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  wilaya: text("wilaya").notNull().default(""),
  priceLabel: text("price_label").notNull().default(""),
  priceValue: integer("price_value"), // DZD, nullable — used by recommendations
  phone: text("phone").notNull().default(""),
  rating: integer("rating").notNull().default(0), // 0..5, bride's own rating
  notes: text("notes").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  createdAt,
});

export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  phaseLabel: text("phase_label").notNull().default(""),
  dueDate: text("due_date").notNull().default(""), // YYYY-MM-DD
  done: integer("done").notNull().default(0),
  createdAt,
});

export const guests = sqliteTable("guests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  side: text("side", { enum: ["bride", "groom", "shared"] })
    .notNull()
    .default("bride"),
  phone: text("phone").notNull().default(""),
  status: text("status", { enum: ["invited", "confirmed", "declined"] })
    .notNull()
    .default("invited"),
  tableNo: integer("table_no"),
  companions: integer("companions").notNull().default(0),
  createdAt,
});

export const inspiration = sqliteTable("inspiration", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  category: text("category").notNull().default(""),
  note: text("note").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  createdAt,
});

/** Trousseau (الجهاز) items. */
export const trousseauItems = sqliteTable("trousseau_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default(""),
  bought: integer("bought").notNull().default(0),
  price: integer("price"), // DZD, nullable
  shop: text("shop").notNull().default(""),
  createdAt,
});

/** Single-row invitation card design (id = 1). */
export const invitation = sqliteTable("invitation", {
  id: integer("id").primaryKey(),
  templateId: text("template_id").notNull().default("classic"),
  colorTheme: text("color_theme").notNull().default("gold"),
  customText: text("custom_text").notNull().default(""),
  venue: text("venue").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const scheduleItems = sqliteTable("schedule_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  timeLabel: text("time_label").notNull().default(""),
  title: text("title").notNull(),
  note: text("note").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt,
});

export const songs = sqliteTable("songs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  artist: text("artist").notNull().default(""),
  genre: text("genre").notNull().default(""),
  createdAt,
});

/** Henna & tasdira checklist. */
export const hennaItems = sqliteTable("henna_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  part: text("part", { enum: ["henna", "tasdira"] }).notNull().default("henna"),
  done: integer("done").notNull().default(0),
  note: text("note").notNull().default(""),
  createdAt,
});

export const albumPhotos = sqliteTable("album_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  caption: text("caption").notNull().default(""),
  imageBlobKey: text("image_blob_key").notNull(),
  createdAt,
});

/** Favorite gallery designs (keys refer to the built-in gallery catalog). */
export const dressFavorites = sqliteTable("dress_favorites", {
  designKey: text("design_key").primaryKey(),
  createdAt,
});

/** The owner's own uploaded designs («تصاميم بشرى») — filled only from her uploads. */
export const ownDesigns = sqliteTable("own_designs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  fabric: text("fabric").notNull().default(""),
  cut: text("cut").notNull().default(""),
  embroidery: text("embroidery").notNull().default(""),
  description: text("description").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  createdAt,
});

/** Single-row custom dress order (id = 1). Stage 0..5. */
export const dressOrder = sqliteTable("dress_order", {
  id: integer("id").primaryKey(),
  designName: text("design_name").notNull().default(""),
  cut: text("cut").notNull().default(""),
  fabric: text("fabric").notNull().default(""),
  color: text("color").notNull().default(""),
  bust: text("bust").notNull().default(""),
  waist: text("waist").notNull().default(""),
  hips: text("hips").notNull().default(""),
  height: text("height").notNull().default(""),
  budget: integer("budget").notNull().default(0),
  agreedPrice: integer("agreed_price").notNull().default(0),
  stage: integer("stage").notNull().default(0),
  designerName: text("designer_name").notNull().default(""),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** Message log inside the designer section (both sides recorded by the bride). */
export const dressMessages = sqliteTable("dress_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sender: text("sender", { enum: ["bride", "designer"] })
    .notNull()
    .default("bride"),
  body: text("body").notNull(),
  createdAt,
});

/** Anonymous usage events for the admin dashboard. No plan content, ever. */
export const analyticsEvents = sqliteTable("analytics_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  visitorId: text("visitor_id").notNull(),
  eventType: text("event_type").notNull(), // visit | section | feature | view | order
  section: text("section").notNull().default(""),
  label: text("label").notNull().default(""),
  wilaya: text("wilaya").notNull().default(""),
  createdAt,
});

/** Single-row admin config (id = 1): SHA-256 hash of the owner's PIN. */
export const adminConfig = sqliteTable("admin_config", {
  id: integer("id").primaryKey(),
  pinHash: text("pin_hash").notNull().default(""),
});

/** Real photos the admin uploaded for catalog venues, keyed by venue name. */
export const venuePhotos = sqliteTable("venue_photos", {
  venueName: text("venue_name").primaryKey(),
  imageBlobKey: text("image_blob_key").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
