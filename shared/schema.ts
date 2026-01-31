import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, real, integer, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const markets = pgTable("markets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  eventTicker: text("event_ticker").notNull().unique(),
  title: text("title").notNull(),
  customName: text("custom_name"),
  category: text("category"),
  status: text("status").notNull().default("active"),
  source: text("source").notNull().default("kalshi"),
  sourceUrl: text("source_url").notNull(),
  alertThreshold: real("alert_threshold"),
  showYesOnly: boolean("show_yes_only").default(false),
  lastPolledAt: timestamp("last_polled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const contracts = pgTable("contracts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  marketId: varchar("market_id").notNull().references(() => markets.id, { onDelete: "cascade" }),
  ticker: text("ticker").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  yesPrice: real("yes_price").notNull().default(0),
  noPrice: real("no_price").notNull().default(0),
  previousYesPrice: real("previous_yes_price"),
  volume: integer("volume").default(0),
  openInterest: integer("open_interest").default(0),
  status: text("status").notNull().default("active"),
  lastUpdatedAt: timestamp("last_updated_at").defaultNow().notNull(),
});

export const probabilityHistory = pgTable("probability_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractId: varchar("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  yesPrice: real("yes_price").notNull(),
  noPrice: real("no_price").notNull(),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
});

export const alerts = pgTable("alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractId: varchar("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  contractTicker: text("contract_ticker").notNull(),
  contractTitle: text("contract_title").notNull(),
  previousProbability: real("previous_probability").notNull(),
  newProbability: real("new_probability").notNull(),
  changePercent: real("change_percent").notNull(),
  sentToSlack: boolean("sent_to_slack").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slackWebhookUrl: text("slack_webhook_url"),
  alertThreshold: real("alert_threshold").notNull().default(10),
  pollingIntervalSeconds: integer("polling_interval_seconds").notNull().default(60),
  isPollingEnabled: boolean("is_polling_enabled").notNull().default(true),
});

export const insertMarketSchema = createInsertSchema(markets).omit({
  id: true,
  lastPolledAt: true,
  createdAt: true,
});

export type MarketSource = "kalshi" | "polymarket";

export const insertContractSchema = createInsertSchema(contracts).omit({
  id: true,
  lastUpdatedAt: true,
});

export const insertProbabilityHistorySchema = createInsertSchema(probabilityHistory).omit({
  id: true,
  recordedAt: true,
});

export const insertAlertSchema = createInsertSchema(alerts).omit({
  id: true,
  createdAt: true,
});

export const insertSettingsSchema = createInsertSchema(settings).omit({
  id: true,
});

export type InsertMarket = z.infer<typeof insertMarketSchema>;
export type Market = typeof markets.$inferSelect;

export type InsertContract = z.infer<typeof insertContractSchema>;
export type Contract = typeof contracts.$inferSelect;

export type InsertProbabilityHistory = z.infer<typeof insertProbabilityHistorySchema>;
export type ProbabilityHistory = typeof probabilityHistory.$inferSelect;

export type InsertAlert = z.infer<typeof insertAlertSchema>;
export type Alert = typeof alerts.$inferSelect;

export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settings.$inferSelect;

export type MarketWithContracts = Market & {
  contracts: Contract[];
};
