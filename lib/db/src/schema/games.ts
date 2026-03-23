import { pgTable, text, timestamp, numeric, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const gameTypeEnum = pgEnum("game_type", ["freefire", "pubg", "steam"]);

export const gameProductsTable = pgTable("game_products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  game: gameTypeEnum("game").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const gamePurchasesTable = pgTable("game_purchases", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => usersTable.id),
  productId: text("product_id").notNull().references(() => gameProductsTable.id),
  code: text("code").notNull(),
  playerId: text("player_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertGameProductSchema = createInsertSchema(gameProductsTable).omit({
  createdAt: true,
});
export const insertGamePurchaseSchema = createInsertSchema(gamePurchasesTable).omit({
  createdAt: true,
});
export type InsertGameProduct = z.infer<typeof insertGameProductSchema>;
export type GameProduct = typeof gameProductsTable.$inferSelect;
export type InsertGamePurchase = z.infer<typeof insertGamePurchaseSchema>;
export type GamePurchase = typeof gamePurchasesTable.$inferSelect;
