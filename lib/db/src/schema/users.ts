import { pgTable, text, timestamp, numeric, pgEnum, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userRoleEnum = pgEnum("user_role", ["admin", "wholesale", "retail"]);

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  shopName: text("shop_name"),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  role: userRoleEnum("role").notNull().default("retail"),
  balance: numeric("balance", { precision: 12, scale: 2 }).notNull().default("0"),
  referralCode: text("referral_code").unique(),
  referredBy: text("referred_by"),
  commissionRate: numeric("commission_rate", { precision: 5, scale: 2 }).notNull().default("2"),
  isActive: boolean("is_active").notNull().default(true),
  profileComplete: boolean("profile_complete").notNull().default(false),
  pinEnabled: boolean("pin_enabled").notNull().default(false),
  pinCode: text("pin_code"),
  markupConfig: jsonb("markup_config").$type<{ flexy?: number; iptv?: number; games?: number; default?: number }>(),
  retailPriceConfig: jsonb("retail_price_config").$type<{
    flexy?: Record<string, number>;
    cards?: Record<string, number>;
    idoom_cards?: Record<string, number>;
    idoom_direct?: Record<string, number>;
  }>(),
  wilaya: text("wilaya"),
  municipality: text("municipality"),
  address: text("address"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  createdAt: true,
  updatedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
