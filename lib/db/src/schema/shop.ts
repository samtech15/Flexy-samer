import { pgTable, text, timestamp, numeric, integer, pgEnum, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const repairStatusEnum = pgEnum("repair_status", [
  "received",
  "diagnosing",
  "repairing",
  "ready",
  "delivered",
]);

export const inventoryCategoryEnum = pgEnum("inventory_category", [
  "phones",
  "accessories",
  "spare_parts",
]);

export const repairTicketsTable = pgTable("repair_tickets", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  deviceModel: text("device_model").notNull(),
  issue: text("issue").notNull(),
  status: repairStatusEnum("status").notNull().default("received"),
  estimatedCost: numeric("estimated_cost", { precision: 10, scale: 2 }),
  actualCost: numeric("actual_cost", { precision: 10, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const inventoryTable = pgTable("inventory", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  name: text("name").notNull(),
  category: inventoryCategoryEnum("category").notNull(),
  quantity: integer("quantity").notNull().default(0),
  buyPrice: numeric("buy_price", { precision: 10, scale: 2 }).notNull(),
  sellPrice: numeric("sell_price", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const salesTable = pgTable("sales", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  inventoryId: text("inventory_id").notNull().references(() => inventoryTable.id),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
  totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull(),
  customerName: text("customer_name"),
  customerPhone: text("customer_phone"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRepairTicketSchema = createInsertSchema(repairTicketsTable).omit({
  createdAt: true,
  updatedAt: true,
});
export const insertInventorySchema = createInsertSchema(inventoryTable).omit({
  createdAt: true,
  updatedAt: true,
});
export const insertSaleSchema = createInsertSchema(salesTable).omit({
  createdAt: true,
});
export type InsertRepairTicket = z.infer<typeof insertRepairTicketSchema>;
export type RepairTicket = typeof repairTicketsTable.$inferSelect;
export type InsertInventory = z.infer<typeof insertInventorySchema>;
export type Inventory = typeof inventoryTable.$inferSelect;
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type Sale = typeof salesTable.$inferSelect;
