import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull().unique(), // "YYYY-MM-DD", local time
  body: text("body").notNull().default(""),
  status: text("status", { enum: ["draft", "final"] }).notNull().default("draft"),
  wordCount: integer("word_count").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const extractions = sqliteTable("extractions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id")
    .notNull()
    .unique()
    .references(() => entries.id),
  model: text("model").notNull(),
  result: text("result").notNull(), // JSON: ExtractionResult
  status: text("status", { enum: ["ok", "pending", "failed"] }).notNull().default("ok"),
  error: text("error"),
  createdAt: text("created_at").notNull(),
});

export const themes = sqliteTable("themes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  firstSeen: text("first_seen").notNull(),
  lastSeen: text("last_seen").notNull(),
  mentionCount: integer("mention_count").notNull().default(0),
});

export const syntheses = sqliteTable("syntheses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fromDate: text("from_date").notNull(),
  toDate: text("to_date").notNull(),
  entryCount: integer("entry_count").notNull(),
  model: text("model").notNull(),
  result: text("result").notNull(), // JSON: Synthesis
  createdAt: text("created_at").notNull(),
});
