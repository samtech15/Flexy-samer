import { pgTable, text, timestamp, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { transactionsTable } from "./transactions";

export const commissionsTable = pgTable("commissions", {
  id: text("id").primaryKey(),
  wholesaleId: text("wholesale_id").notNull().references(() => usersTable.id),
  retailId: text("retail_id").notNull().references(() => usersTable.id),
  transactionId: text("transaction_id").references(() => transactionsTable.id),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  percentage: numeric("percentage", { precision: 5, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCommissionSchema = createInsertSchema(commissionsTable).omit({
  createdAt: true,
});
export type InsertCommission = z.infer<typeof insertCommissionSchema>;
export type Commission = typeof commissionsTable.$inferSelect;
