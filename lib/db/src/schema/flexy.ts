import { pgTable, text, timestamp, numeric, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const flexyOperatorEnum = pgEnum("flexy_operator", ["mobilis", "djezzy", "ooredoo"]);

export const flexyRechargesTable = pgTable("flexy_recharges", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  operator: flexyOperatorEnum("operator").notNull(),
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
