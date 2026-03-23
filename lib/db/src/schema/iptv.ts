import { pgTable, text, timestamp, numeric, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const iptvDurationEnum = pgEnum("iptv_duration", ["1month", "3months", "12months"]);

export const iptvProductsTable = pgTable("iptv_products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  duration: iptvDurationEnum("duration").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const iptvSubscriptionsTable = pgTable("iptv_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  productId: text("product_id").notNull().references(() => iptvProductsTable.id),
  code: text("code").notNull(),
  activatedAt: timestamp("activated_at"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertIptvProductSchema = createInsertSchema(iptvProductsTable).omit({
  createdAt: true,
});
export const insertIptvSubscriptionSchema = createInsertSchema(iptvSubscriptionsTable).omit({
  createdAt: true,
});
export type InsertIptvProduct = z.infer<typeof insertIptvProductSchema>;
export type IptvProduct = typeof iptvProductsTable.$inferSelect;
export type InsertIptvSubscription = z.infer<typeof insertIptvSubscriptionSchema>;
export type IptvSubscription = typeof iptvSubscriptionsTable.$inferSelect;
