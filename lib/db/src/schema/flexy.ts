import { pgTable, text, timestamp, numeric, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const flexyRechargesTable = pgTable("flexy_recharges", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  operator: text("operator").notNull(),
  phoneNumber: text("phone_number").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("completed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFlexyRechargeSchema = createInsertSchema(flexyRechargesTable).omit({
  createdAt: true,
});
export type InsertFlexyRecharge = z.infer<typeof insertFlexyRechargeSchema>;
export type FlexyRecharge = typeof flexyRechargesTable.$inferSelect;

export const flexyCardInventoryTable = pgTable("flexy_card_inventory", {
  id: text("id").primaryKey(),
  operator: text("operator").notNull(),
  denomination: numeric("denomination", { precision: 10, scale: 2 }).notNull(),
  code: text("code").notNull(),
  isUsed: boolean("is_used").notNull().default(false),
  usedBy: text("used_by").references(() => usersTable.id),
  usedAt: timestamp("used_at"),
  addedBy: text("added_by").references(() => usersTable.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFlexyCardInventorySchema = createInsertSchema(flexyCardInventoryTable).omit({
  createdAt: true,
  isUsed: true,
  usedBy: true,
  usedAt: true,
});
export type InsertFlexyCardInventory = z.infer<typeof insertFlexyCardInventorySchema>;
export type FlexyCardInventory = typeof flexyCardInventoryTable.$inferSelect;

export const flexyCardPurchasesTable = pgTable("flexy_card_purchases", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  cardId: text("card_id").notNull().references(() => flexyCardInventoryTable.id),
  operator: text("operator").notNull(),
  denomination: numeric("denomination", { precision: 10, scale: 2 }).notNull(),
  code: text("code").notNull(),
  amountPaid: numeric("amount_paid", { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FlexyCardPurchase = typeof flexyCardPurchasesTable.$inferSelect;
